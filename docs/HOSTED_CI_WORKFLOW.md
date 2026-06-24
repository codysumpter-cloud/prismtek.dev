Hosted CI workflow for prismtek-site

Purpose
Move typecheck, tests, and build work off a low-memory laptop and onto GitHub-hosted runners.

Workflow file path
.github/workflows/hosted-ci.yml

Workflow content
name: Hosted CI

on:
  push:
    branches:
      - main
  pull_request:
  workflow_dispatch:

concurrency:
  group: hosted-ci-${{ github.ref }}
  cancel-in-progress: true

jobs:
  validate:
    runs-on: ubuntu-latest
    timeout-minutes: 20
    permissions:
      contents: read
    steps:
      - name: Checkout
        uses: actions/checkout@v4

      - name: Setup Node
        uses: actions/setup-node@v4
        with:
          node-version: 22.12.0
          cache: npm

      - name: Install dependencies
        run: npm ci

      - name: Type check
        run: npm run check

      - name: Tests
        run: npm test

      - name: Build
        run: npm run build

Validation intent
This uses the repo's existing package-lock, Node 22 requirement, check script, test script, and build script.
