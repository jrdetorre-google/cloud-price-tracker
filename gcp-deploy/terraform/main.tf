# Terraform Configuration for Google Cloud Platform (GCP)
# Cloud Price Tracker Infrastructure-as-Code

terraform {
  required_version = ">= 1.3.0"
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = ">= 4.50.0"
    }
  }
}

provider "google" {
  project = var.project_id
  region  = var.region
}

# --- VARIABLES ---

variable "project_id" {
  type        = string
  description = "El ID del proyecto de Google Cloud"
}

variable "region" {
  type        = string
  default     = "europe-west3"
  description = "La región geográfica de GCP para desplegar los recursos (ej: europe-west3, us-central1)"
}

variable "service_name" {
  type        = string
  default     = "cloud-price-tracker"
  description = "Nombre del servicio de Cloud Run"
}

# --- HABILITACIÓN DE APIS EN GCP ---

resource "google_project_service" "apis" {
  for_each = toset([
    "run.googleapis.com",
    "firestore.googleapis.com",
    "scheduler.googleapis.com",
    "secretmanager.googleapis.com",
    "artifactregistry.googleapis.com",
    "cloudbuild.googleapis.com"
  ])
  service            = each.key
  disable_on_destroy = false
}

# --- BASE DE DATOS FIRESTORE (MODO NATIVO) ---

resource "google_firestore_database" "database" {
  depends_on  = [google_project_service.apis]
  project     = var.project_id
  name        = "(default)"
  location_id = var.region
  type        = "FIRESTORE_ONLY" # Representa Modo Nativo

  concurrency_mode = "OPTIMISTIC"
}

# --- REPOSITORIO DE ARTIFACT REGISTRY ---

resource "google_artifact_registry_repository" "repo" {
  depends_on    = [google_project_service.apis]
  location      = var.region
  repository_id = var.service_name
  description   = "Repositorio Docker para las imágenes del Cloud Price Tracker"
  format        = "DOCKER"
}

# --- CUENTA DE SERVICIO PARA CLOUD SCHEDULER ---

resource "google_service_account" "scheduler_sa" {
  depends_on   = [google_project_service.apis]
  account_id   = "price-tracker-scheduler-sa"
  display_name = "Price Tracker Scheduler Service Account"
}

# --- SERVICIO CLOUD RUN ---

resource "google_cloud_run_v2_service" "tracker_service" {
  depends_on = [
    google_project_service.apis,
    google_firestore_database.database
  ]
  name     = var.service_name
  location = var.region
  ingress  = "INGRESS_TRAFFIC_ALL"

  template {
    containers {
      image = "${var.region}-docker.pkg.dev/${var.project_id}/${google_artifact_registry_repository.repo.repository_id}/app:latest"
      
      ports {
        container_port = 3001
      }

      resources {
        limits = {
          cpu    = "1"
          memory = "512Mi"
        }
      }

      env {
        name  = "NODE_ENV"
        value = "production"
      }
      env {
        name  = "GCP_PROJECT_ID"
        value = var.project_id
      }
    }
  }
}

# --- PERMISOS IAM ---

# Permitir accesos públicos (unauthenticated) a la API y el Dashboard
resource "google_cloud_run_v2_service_iam_member" "public_access" {
  name     = google_cloud_run_v2_service.tracker_service.name
  location = google_cloud_run_v2_service.tracker_service.location
  role     = "roles/run.invoker"
  member   = "allUsers"
}

# Permitir a Cloud Scheduler invocar el servicio Cloud Run de forma autenticada
resource "google_cloud_run_v2_service_iam_member" "scheduler_invoker" {
  name     = google_cloud_run_v2_service.tracker_service.name
  location = google_cloud_run_v2_service.tracker_service.location
  role     = "roles/run.invoker"
  member   = "serviceAccount:${google_service_account.scheduler_sa.email}"
}

# --- TRABAJO PROGRAMADO (CLOUD SCHEDULER CRON) ---

resource "google_cloud_scheduler_job" "hourly_sweep" {
  depends_on = [google_project_service.apis]
  name       = "price-tracker-hourly-check"
  description = "Invocador programado cada hora para el barrido masivo de precios"
  schedule   = "0 * * * *"
  time_zone  = "Europe/Madrid"

  http_target {
    http_method = "POST"
    uri         = "${google_cloud_run_v2_service.tracker_service.uri}/api/products/trigger-check"
    
    oidc_token {
      service_account_email = google_service_account.scheduler_sa.email
    }
  }
}

# --- OUTPUTS ---

output "cloud_run_url" {
  value       = google_cloud_run_v2_service.tracker_service.uri
  description = "La URL pública asignada al servicio Cloud Price Tracker"
}

output "artifact_registry_repository_url" {
  value       = "${var.region}-docker.pkg.dev/${var.project_id}/${google_artifact_registry_repository.repo.repository_id}"
  description = "Dirección del repositorio de Artifact Registry para subir imágenes Docker"
}
