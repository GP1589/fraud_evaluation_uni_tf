# Imagen de desarrollo/smoke del agente (el agente NO expone HTTP).
# Para AWS se usa Dockerfile.lambda (worker SQS).
FROM python:3.12-slim

COPY --from=ghcr.io/astral-sh/uv:latest /uv /uvx /bin/

ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    UV_PROJECT_ENVIRONMENT=/app/.venv

WORKDIR /app

COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-install-project --no-dev

COPY . .

CMD ["/app/.venv/bin/python", "-m", "pytest"]
