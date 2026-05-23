# dw-web — Next.js 16 frontend
# Run as a single service (no docker-compose needed).
#
# Quick start:  cp .env.example .env  &&  make install  &&  make dev
# Default dev port: 3000

.PHONY: help install dev build start lint docker-build docker-run clean

IMAGE   ?= dw-web
PORT    ?= 3000
ENVFILE ?= .env

help:                ## Show this help
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN{FS=":.*?## "}{printf "  \033[36m%-15s\033[0m %s\n", $$1, $$2}'

install:             ## npm install
	npm install

dev:                 ## Start Next.js dev server
	npm run dev

build:               ## Production build
	npm run build

start: build         ## Run production server
	npm run start

lint:                ## ESLint
	npm run lint

docker-build:        ## Build standalone Docker image
	docker build -t $(IMAGE) .

docker-run: docker-build  ## Run image standalone on $(PORT)
	docker run --rm -p $(PORT):3000 --env-file $(ENVFILE) --name $(IMAGE) $(IMAGE)

clean:               ## Remove .next + node_modules
	rm -rf .next node_modules
