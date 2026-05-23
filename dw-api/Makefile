# dw-api — NestJS backend
# Run as a single service (no docker-compose needed).
#
# Prereq: Postgres reachable at $DATABASE_URL (see .env.example).
# Quick start:  cp .env.example .env  &&  make install  &&  make dev

.PHONY: help install dev build start test test-watch test-cov lint docker-build docker-run clean

IMAGE  ?= dw-api
PORT   ?= 3001
ENVFILE ?= .env

help:                ## Show this help
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN{FS=":.*?## "}{printf "  \033[36m%-15s\033[0m %s\n", $$1, $$2}'

install:             ## npm install
	npm install

dev:                 ## Start in watch mode (uses .env)
	npm run start:dev

build:               ## Compile TypeScript to dist/
	npm run build

start: build         ## Run production build
	npm run start:prod

test:                ## Run Jest unit tests
	npm test

test-watch:          ## Jest watch mode
	npm run test:watch

test-cov:            ## Jest with coverage
	npm run test:cov

lint:                ## ESLint --fix
	npm run lint

docker-build:        ## Build standalone Docker image
	docker build -t $(IMAGE) .

docker-run: docker-build  ## Run image standalone on $(PORT) (needs external Postgres via .env)
	docker run --rm -p $(PORT):$(PORT) --env-file $(ENVFILE) --name $(IMAGE) $(IMAGE)

clean:               ## Remove dist + node_modules
	rm -rf dist node_modules
