.PHONY: help up down build logs backend frontend clean test install setup

# Default target
help:
	@echo "Available commands:"
	@echo "  make up        - Start all services with Docker Compose"
	@echo "  make down      - Stop all services"
	@echo "  make build     - Build Docker images"
	@echo "  make logs      - View logs from all services"
	@echo "  make backend   - Run backend locally (requires Python 3.11+)"
	@echo "  make frontend  - Run frontend locally (requires Node 18+)"
	@echo "  make clean     - Clean generated files and Docker containers"
	@echo "  make test      - Run all tests"
	@echo "  make install   - Install dependencies for local development"
	@echo "  make setup     - Initial project setup"

# Docker Compose commands
up:
	docker-compose up -d

down:
	docker-compose down

build:
	docker-compose build --no-cache

logs:
	docker-compose logs -f

# Local development
backend:
	cd backend && pip install -r requirements.txt && python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

frontend:
	cd frontend && npm install && npm run dev

# Utility commands
clean:
	docker-compose down -v
	docker system prune -f
	find . -type d -name __pycache__ -exec rm -rf {} + 2>/dev/null || true
	find . -type d -name node_modules -exec rm -rf {} + 2>/dev/null || true
	rm -rf backend/data/generated/*
	rm -rf backend/data/processed/*

test:
	cd backend && python -m pytest tests/ -v

coverage:
	cd backend && python -m pytest --cov=app tests/

install:
	cd backend && pip install -r requirements.txt
	cd frontend && npm install

setup:
	cp .env.example .env
	cp backend/.env.example backend/.env
	cp frontend/.env.example frontend/.env.local
	@echo "Setup complete! Please configure your .env files with API keys."

# Backend-specific
test-backend:
	cd backend && python -m pytest tests/ -v

lint-backend:
	cd backend && flake8 app/ tests/ --max-line-length=100

format-backend:
	cd backend && black app/ tests/ --line-length=100

# Frontend-specific
test-frontend:
	cd frontend && npm run test

lint-frontend:
	cd frontend && npm run lint

build-frontend:
	cd frontend && npm run build
