FROM mcr.microsoft.com/devcontainers/base:ubuntu-24.04

ARG NODE_MAJOR=22
ARG OPENCLAW_PACKAGE=openclaw

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates curl git jq make python3 python3-pip python3-venv \
    bash tini unzip && \
    rm -rf /var/lib/apt/lists/*

RUN curl -fsSL https://deb.nodesource.com/setup_${NODE_MAJOR}.x | bash - && \
    apt-get update && apt-get install -y --no-install-recommends nodejs && \
    npm install -g npm@latest wrangler@4 "${OPENCLAW_PACKAGE}"

RUN mkdir -p /workspace /var/lib/openclaw /workspace/.runtime

WORKDIR /workspace

ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["bash", "-lc", "sleep infinity"]
