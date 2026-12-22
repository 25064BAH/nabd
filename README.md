# NABD (نبض) – Healthcare & Pharmacy OS
**OFFLINE-FIRST HEALTH SYSTEM**

Plateforme de gestion hospitalière et pharmaceutique, bilingue FR/AR, PWA installable, Offline-First (IndexedDB + file de synchronisation idempotente), adaptée au contexte mauritanien (2G/3G, Africa/Nouakchott, MRU).

## Prérequis
- Node.js ≥ 20
- MySQL 8+ (ou Docker)
- npm

## Installation

### 1. Backend
```bash
cd backend
cp .env.example .env      # renseigner DB, JWT secrets
npm install