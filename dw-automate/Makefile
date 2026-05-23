# dw-automate — Playwright e2e suite
# Run as a single service (no docker-compose needed).
#
# Prereq: dw-web running on $BASE_URL, dw-api on $API_URL (see .env.example).
# Quick start:  cp .env.example .env  &&  make install  &&  make browsers  &&  make test

.PHONY: help install browsers test test-ui test-headed report clean

help:                ## Show this help
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN{FS=":.*?## "}{printf "  \033[36m%-15s\033[0m %s\n", $$1, $$2}'

install:             ## npm install
	npm install

browsers:            ## Install Playwright browsers (chromium only)
	npx playwright install chromium

test:                ## Run all e2e tests headless
	npx playwright test

test-ui:             ## Run tests with Playwright UI mode
	npx playwright test --ui

test-headed:         ## Run tests with headed browser
	npx playwright test --headed

report:              ## Open last HTML report
	npx playwright show-report

clean:               ## Remove node_modules, results, reports
	rm -rf node_modules test-results playwright-report
