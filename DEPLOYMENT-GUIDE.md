# 🚀 GeniDoc Hayat - Guide de Déploiement Complet

## Table des matières

1. [Prérequis](#prérequis)
2. [Déploiement Local](#déploiement-local)
3. [Déploiement Docker](#déploiement-docker)
4. [Déploiement Production](#déploiement-production)
5. [Configuration Sécurité](#configuration-sécurité)
6. [Troubleshooting](#troubleshooting)

---

## Prérequis

### Système

- **OS**: Linux (Ubuntu 20.04+), macOS, ou Windows (WSL2)
- **RAM**: Minimum 4GB (8GB+ recommandé)
- **Disk**: 10GB libre

### Logiciels obligatoires

```bash
# Node.js 18+
node --version  # v18.0.0+
npm --version   # 9.0.0+

# Docker & Docker Compose
docker --version  # 20.10+
docker-compose --version  # v2.0+

# PostgreSQL client (pour développement)
psql --version  # 14+
```

### Installation sur Windows (WSL2)

```bash
# 1. Installer WSL2
wsl --install -d Ubuntu-22.04

# 2. Dans WSL, installer Node
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# 3. Installer Docker Desktop (avec WSL2 integration)
# Télécharger depuis docker.com

# 4. Installer PostgreSQL client
sudo apt-get install -y postgresql-client
```

---

## Déploiement Local

### Étape 1: Cloner et configurer

```bash
# Cloner le repo
git clone https://github.com/genidoc/hayat.git
cd genidoc-hayat

# Copier la configuration
cp .env.example .env

# 🔑 IMPORTANT: Éditer .env et ajouter des valeurs sécurisées
# - Générer JWT_SECRET: openssl rand -hex 32
# - Générer ENCRYPTION_KEY: openssl rand -hex 16
```

### Étape 2: Générer les clés de sécurité

```bash
# JWT Secret
JWT_SECRET=$(openssl rand -hex 32)
echo "JWT_SECRET=$JWT_SECRET" >> .env

# Encryption Key
ENCRYPTION_KEY=$(openssl rand -hex 16)
echo "ENCRYPTION_KEY=$ENCRYPTION_KEY" >> .env

# Database Password
DB_PASSWORD=$(openssl rand -hex 16)
echo "DB_PASSWORD=$DB_PASSWORD" >> .env
```

### Étape 3: Démarrer avec Docker Compose

```bash
# Démarrer tous les services
docker-compose up -d

# Attendre que PostgreSQL soit prêt
docker-compose logs postgres | grep "database system is ready"

# Vérifier la santé
docker-compose ps
```

### Étape 4: Initialiser la base de données

```bash
# Exécuter le script d'initialisation
docker exec -e DB_HOST=postgres \
            -e DB_USER=genidoc \
            -e DB_PASSWORD=$(grep DB_PASSWORD .env | cut -d= -f2) \
            -e DB_NAME=genidoc_hayat \
            genidoc_postgres \
            bash /scripts/init-db.sh

# Ou manuellement
docker-compose exec postgres psql -U genidoc -d genidoc_hayat -f /docker-entrypoint-initdb.d/01-schema.sql
```

### Étape 5: Installer les dépendances

```bash
# Backend
cd backend/api-gateway
npm install

# Frontend (nouveau terminal)
cd frontend
npm install
```

### Étape 6: Lancer les services

```bash
# Terminal 1: API Gateway
cd backend/api-gateway
npm start
# → http://localhost:3000

# Terminal 2: Frontend
cd frontend
npm start
# → http://localhost:3001

# Terminal 3: Logs Docker
docker-compose logs -f
```

---

## Déploiement Docker

### Build des images

```bash
# Builder l'image API
docker build -t genidoc-api:7.0 \
  --build-arg NODE_ENV=development \
  -f backend/api-gateway/Dockerfile \
  backend/api-gateway/

# Builder l'image Frontend
docker build -t genidoc-frontend:7.0 \
  -f frontend/Dockerfile \
  frontend/

# Vérifier les images
docker images | grep genidoc
```

### Exécuter avec Docker Compose complet

```bash
# Utiliser le fichier docker-compose.yml complète
docker-compose --file docker-compose.yml up -d

# Vérifier les services
docker-compose ps

# Logs
docker-compose logs -f api-gateway
docker-compose logs -f frontend
```

### Arrêter les services

```bash
# Arrêter mais garder les volumes (données persistent)
docker-compose down

# Arrêter et nettoyer (⚠️ supprime les données!)
docker-compose down -v
```

### Logs et monitoring

```bash
# Logs en temps réel
docker-compose logs -f

# Logs d'un service spécifique
docker-compose logs -f postgres

# Stats des conteneurs
docker stats

# Entrer dans un conteneur
docker exec -it genidoc_api_gateway bash
```

---

## Déploiement Production

### 1. Infrastructure Cloud

#### Utiliser AWS ECS

```yaml
# ecs-task-definition.json
{
  "family": "genidoc-hayat",
  "networkMode": "awsvpc",
  "requiresCompatibilities": ["FARGATE"],
  "cpu": "1024",
  "memory": "2048",
  "containerDefinitions":
    [
      {
        "name": "api-gateway",
        "image": "YOUR_REGISTRY/genidoc-api:7.0",
        "portMappings": [{ "containerPort": 3000 }],
        "environment":
          [
            { "name": "DATABASE_URL", "value": "postgresql://..." },
            { "name": "NODE_ENV", "value": "production" },
          ],
        "logConfiguration":
          {
            "logDriver": "awslogs",
            "options":
              {
                "awslogs-group": "/ecs/genidoc",
                "awslogs-region": "us-east-1",
              },
          },
      },
    ],
}
```

#### Utiliser Azure Container Instances

```bash
az container create \
  --resource-group genidoc \
  --name genidoc-api \
  --image YOUR_REGISTRY/genidoc-api:7.0 \
  --ports 3000 \
  --environment-variables \
    NODE_ENV=production \
    DATABASE_URL="postgresql://..." \
  --restart-policy Always
```

#### Utiliser Kubernetes (EKS/GKE/AKS)

```yaml
# k8s/deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: genidoc-api
spec:
  replicas: 3
  selector:
    matchLabels:
      app: genidoc-api
  template:
    metadata:
      labels:
        app: genidoc-api
    spec:
      containers:
        - name: api-gateway
          image: YOUR_REGISTRY/genidoc-api:7.0
          ports:
            - containerPort: 3000
          env:
            - name: DATABASE_URL
              valueFrom:
                secretKeyRef:
                  name: genidoc-secrets
                  key: database-url
          resources:
            requests:
              memory: "512Mi"
              cpu: "250m"
            limits:
              memory: "1Gi"
              cpu: "500m"
```

### 2. Bases de données managées

#### AWS RDS PostgreSQL

```bash
aws rds create-db-instance \
  --db-instance-identifier genidoc-prod \
  --db-instance-class db.t3.medium \
  --engine postgres \
  --engine-version 15.2 \
  --master-username genidoc \
  --master-user-password $(openssl rand -hex 16) \
  --allocated-storage 100 \
  --storage-type gp3 \
  --backup-retention-period 30
```

#### Azure Database for PostgreSQL

```bash
az postgres server create \
  --resource-group genidoc \
  --name genidoc-db \
  --location eastus \
  --sku-name B_Gen5_2 \
  --storage-size 51200 \
  --admin-user genidoc
```

### 3. Redis managé

#### AWS ElastiCache

```bash
aws elasticache create-cache-cluster \
  --cache-cluster-id genidoc-cache \
  --cache-node-type cache.t3.micro \
  --engine redis \
  --engine-version 7.0 \
  --num-cache-nodes 1
```

### 4. SSL/TLS Certificate

#### Avec Let's Encrypt (certbot)

```bash
# Installation
sudo apt-get install certbot python3-certbot-nginx

# Générer certificat
sudo certbot certonly --standalone \
  -d genidoc.ma \
  -d api.genidoc.ma \
  --email admin@genidoc.ma

# Auto-renouvellement
sudo systemctl enable certbot.timer
```

#### Utiliser AWS Certificate Manager

```bash
aws acm request-certificate \
  --domain-name genidoc.ma \
  --validation-method DNS \
  --subject-alternative-names api.genidoc.ma
```

### 5. Nginx Reverse Proxy

```nginx
# /etc/nginx/sites-available/genidoc
upstream api_backend {
    server localhost:3000;
}

upstream frontend {
    server localhost:3001;
}

server {
    listen 80;
    server_name genidoc.ma api.genidoc.ma;
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name genidoc.ma api.genidoc.ma;

    ssl_certificate /etc/letsencrypt/live/genidoc.ma/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/genidoc.ma/privkey.pem;

    # Sécurité
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;
    ssl_prefer_server_ciphers on;

    # Rate limiting
    limit_req_zone $binary_remote_addr zone=api_limit:10m rate=100r/m;
    limit_req zone=api_limit burst=200 nodelay;

    # API Backend
    location /api {
        proxy_pass http://api_backend;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location /auth {
        proxy_pass http://api_backend;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    # Frontend
    location / {
        proxy_pass http://frontend;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    # Gzip compression
    gzip on;
    gzip_types text/plain text/css application/json application/javascript;
}
```

---

## Configuration Sécurité

### 1. Environment Production

```bash
# .env.production
NODE_ENV=production
PORT=3000

# Database: Utiliser service managé (AWS RDS, Azure Database)
DATABASE_URL=postgresql://user:pass@db.aws.amazon.com:5432/genidoc

# Redis: Utiliser service managé (AWS ElastiCache)
REDIS_URL=redis://:password@cache.aws.amazon.com:6379

# JWT
JWT_SECRET=<64-char-random-hex>  # openssl rand -hex 32
JWT_EXPIRY=24h

# Encryption
ENCRYPTION_KEY=<32-char-random-hex>  # openssl rand -hex 16

# Frontend
FRONTEND_URL=https://genidoc.ma
CORS_ORIGIN=https://genidoc.ma

# Compliance
ENABLE_HIPAA_CHECKS=true
ENABLE_RGPD_CHECKS=true
ENABLE_ISO27001_CHECKS=true

# Email (SendGrid ou AWS SES)
SENDGRID_API_KEY=<key>
# ou
AWS_SES_REGION=us-east-1

# Monitoring
SENTRY_DSN=https://...@sentry.io/...
```

### 2. Firewall & Security Groups

#### AWS Security Group

```bash
# Entrantes
- Port 80 (HTTP) from 0.0.0.0/0
- Port 443 (HTTPS) from 0.0.0.0/0
- Port 3000 (API) from ALB only
- Port 5432 (DB) from API EC2 only

# Sortantes
- Port 443 (HTTPS) to 0.0.0.0/0 (API calls)
- Port 5432 (DB) to RDS
- Port 6379 (Redis) to ElastiCache
```

### 3. Backups et Disaster Recovery

#### PostgreSQL Backups

```bash
# Quotidien
0 2 * * * pg_dump -h localhost -U genidoc genidoc_hayat | gzip > /backups/genidoc-$(date +\%Y\%m\%d).sql.gz

# S3 backup
aws s3 sync /backups/ s3://genidoc-backups/daily/ --delete
```

#### RDS Automated Backups

```bash
aws rds modify-db-instance \
  --db-instance-identifier genidoc-prod \
  --backup-retention-period 30 \
  --preferred-backup-window "02:00-03:00"
```

### 4. Monitoring & Alerting

#### CloudWatch (AWS)

```bash
# Create alarm for high error rate
aws cloudwatch put-metric-alarm \
  --alarm-name genidoc-api-errors \
  --alarm-description "Alert on API errors > 5%" \
  --metric-name ErrorRate \
  --namespace AWS/ECS \
  --statistic Average \
  --period 300 \
  --threshold 5 \
  --comparison-operator GreaterThanThreshold
```

#### Prometheus Metrics (Self-hosted)

```bash
# prometheus.yml
global:
  scrape_interval: 15s

scrape_configs:
  - job_name: 'genidoc-api'
    static_configs:
      - targets: ['localhost:3000/metrics']

  - job_name: 'postgres'
    static_configs:
      - targets: ['localhost:9187']
```

---

## Troubleshooting

### Port déjà utilisé

```bash
# Vérifier quel processus
lsof -i :3000
# ou sur Windows
netstat -ano | findstr :3000

# Tuer le processus
kill -9 <PID>
# ou sur Windows
taskkill /PID <PID> /F
```

### Erreur de connexion base de données

```bash
# Vérifier la connexion
docker exec genidoc_postgres psql -U genidoc -d genidoc_hayat -c "SELECT 1;"

# Vérifier les variables d'env
docker exec genidoc_api_gateway env | grep DATABASE

# Logs PostgreSQL
docker-compose logs postgres
```

### Redis Connection Error

```bash
# Vérifier Redis
docker exec genidoc_redis redis-cli ping
# Réponse: PONG

# Vérifier connexion depuis API
docker exec genidoc_api_gateway npm test -- --redis
```

### JWT Token Issues

```bash
# Vérifier token valide
TOKEN="your-token"
node -e "console.log(require('jsonwebtoken').decode('$TOKEN'))"

# Renouveler token
curl -X POST http://localhost:3000/auth/refresh \
  -H "Authorization: Bearer $TOKEN"
```

### Performance Lent

```bash
# Vérifier les resources
docker stats

# Analyser les logs lents
docker logs genidoc_api_gateway | grep "duration" | tail -20

# Augmenter les resources
docker-compose.yml → api-gateway → resources.limits
```

---

## Checklist Déploiement Production

- [ ] Certificat SSL/TLS installé
- [ ] Firewall configuré
- [ ] Database backup configuré
- [ ] Environment variables sécurisées
- [ ] Monitoring et alerting activés
- [ ] HTTPS forcé (redirect 80→443)
- [ ] CORS whitelisting configuré
- [ ] Rate limiting activé
- [ ] Logs centralisés (CloudWatch/Datadog)
- [ ] Health checks configurés
- [ ] Load balancer configuré (si multi-instance)
- [ ] RGPD/HIPAA compliance validée
- [ ] Tests de charge effectués
- [ ] Plan de disaster recovery
- [ ] Documentation mise à jour

---

**Dernière mise à jour**: Janvier 2025
**Version**: 7.0 Production-Ready
