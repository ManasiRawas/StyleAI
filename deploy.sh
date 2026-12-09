#!/usr/bin/env bash
# Deploys StyleAI to Google Cloud Run (frontend + private backend) with Firestore analytics.
#
# Usage:
#   PROJECT_ID=your-project-id ./deploy.sh
# Optional:
#   REGION=asia-south1 PAYMENT_LINK_PREMIUM=https://rzp.io/... PAYMENT_LINK_PRO=https://rzp.io/... ./deploy.sh
#
# Run it again any time to redeploy the latest code.
set -euo pipefail

PROJECT_ID="${PROJECT_ID:?Set PROJECT_ID to your Google Cloud project ID}"
REGION="${REGION:-asia-south1}"
API_SERVICE="styleai-api"
WEB_SERVICE="styleai-web"
SECRET="gemini-api-key"

cd "$(dirname "$0")"
gcloud config set project "$PROJECT_ID" >/dev/null
PROJECT_NUMBER="$(gcloud projects describe "$PROJECT_ID" --format='value(projectNumber)')"
RUNTIME_SA="${PROJECT_NUMBER}-compute@developer.gserviceaccount.com"

echo "==> Enabling Google Cloud APIs"
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com \
  secretmanager.googleapis.com firestore.googleapis.com

echo "==> Firestore (analytics store)"
if ! gcloud firestore databases describe --database="(default)" >/dev/null 2>&1; then
  gcloud firestore databases create --location="$REGION" --type=firestore-native
fi

echo "==> Gemini API key in Secret Manager"
if ! gcloud secrets describe "$SECRET" >/dev/null 2>&1; then
  read -r -s -p "Paste your Gemini API key (input hidden): " GEMINI_KEY; echo
  printf '%s' "$GEMINI_KEY" | gcloud secrets create "$SECRET" --data-file=- --replication-policy=automatic
  unset GEMINI_KEY
fi

echo "==> Permissions for the runtime service account"
gcloud secrets add-iam-policy-binding "$SECRET" --member="serviceAccount:${RUNTIME_SA}" \
  --role=roles/secretmanager.secretAccessor >/dev/null
gcloud projects add-iam-policy-binding "$PROJECT_ID" --member="serviceAccount:${RUNTIME_SA}" \
  --role=roles/datastore.user --condition=None >/dev/null

echo "==> Deploying backend ($API_SERVICE, private)"
gcloud run deploy "$API_SERVICE" \
  --source backend \
  --region "$REGION" \
  --no-allow-unauthenticated \
  --memory 512Mi --cpu 1 --min-instances 0 --max-instances 3 \
  --set-secrets "GEMINI_API_KEY=${SECRET}:latest" \
  --set-env-vars "^@^ANALYTICS_STORE=firestore@PAYMENT_LINK_PREMIUM=${PAYMENT_LINK_PREMIUM:-}@PAYMENT_LINK_PRO=${PAYMENT_LINK_PRO:-}"
API_URL="$(gcloud run services describe "$API_SERVICE" --region "$REGION" --format='value(status.url)')"

# Only the frontend's service account may call the backend
gcloud run services add-iam-policy-binding "$API_SERVICE" --region "$REGION" \
  --member="serviceAccount:${RUNTIME_SA}" --role=roles/run.invoker >/dev/null

echo "==> Deploying frontend ($WEB_SERVICE, public)"
gcloud run deploy "$WEB_SERVICE" \
  --source frontend \
  --region "$REGION" \
  --allow-unauthenticated \
  --memory 512Mi --cpu 1 --min-instances 0 --max-instances 3 \
  --set-env-vars "BACKEND_URL=${API_URL}"
WEB_URL="$(gcloud run services describe "$WEB_SERVICE" --region "$REGION" --format='value(status.url)')"

gcloud run services update "$API_SERVICE" --region "$REGION" \
  --update-env-vars "ALLOWED_ORIGINS=${WEB_URL}" >/dev/null

echo
echo "StyleAI is live: ${WEB_URL}"
echo "Backend (private): ${API_URL}"
