"""Carga de secretos y ensamblado de la cadena de conexión.

El agente recibe por entorno las **piezas** de conexión (`DB_HOST`, `DB_PORT`,
`DB_NAME`, `DB_USER`) y obtiene el password desde Secrets Manager (extensión
de Lambda → SDK → env). Con ellas ensambla `DATABASE_URL` (percent-encode del
password + `?sslmode=require` para RDS) y exporta las claves LLM al proceso.

Vive en la raíz de `agents/`, FUERA del paquete `src`: su `__init__` activa la
observabilidad al importarse y `database_url` es obligatorio, así que este
módulo debe poder ejecutarse sin importar `src.*`.
"""

import json
import logging
import os
import urllib.parse
import urllib.request

log = logging.getLogger("secrets")

_SECRETS_MANAGER_ARN = os.environ.get("SECRETS_MANAGER_ARN", "")


def _dotenv_entries() -> dict:
    """Lee `.env` (si existe) como fallback para local, sin sobreescribir env."""
    entries: dict[str, str] = {}
    try:
        with open(".env", encoding="utf-8") as fh:
            for raw in fh:
                line = raw.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                key, _, value = line.partition("=")
                entries[key.strip()] = value.strip().strip("'\"")
    except FileNotFoundError:
        pass
    return entries


def _cargar_dotenv_al_env() -> None:
    """Exporta `.env` a `os.environ` (setdefault) para que las piezas de
    conexión y las claves funcionen en local; en Lambda no hay `.env`."""
    for key, value in _dotenv_entries().items():
        if value and key not in os.environ:
            os.environ.setdefault(key, value)


def _from_env() -> dict:
    return {
        "db_password": os.environ.get("DB_PASSWORD", ""),
        "gemini_api_key": os.environ.get("GEMINI_API_KEY", ""),
        "opencode_api_key": os.environ.get("OPENCODE_API_KEY", "")
        or os.environ.get("OPENAI_API_KEY", ""),
        "anthropic_api_key": os.environ.get("ANTHROPIC_API_KEY", ""),
        "langsmith_api_key": os.environ.get("LANGSMITH_API_KEY", ""),
    }


def _from_extension() -> dict:
    url = f"http://localhost:2773/secretsmanager/get?secretId={_SECRETS_MANAGER_ARN}"
    req = urllib.request.Request(
        url,
        headers={
            "X-Aws-Parameters-Secrets-Token": os.environ.get("AWS_SESSION_TOKEN", ""),
        },
    )
    with urllib.request.urlopen(req, timeout=3) as resp:
        payload = json.loads(resp.read())
    return json.loads(payload["SecretString"])


def _from_sdk() -> dict:
    import boto3

    client = boto3.client("secretsmanager")
    resp = client.get_secret_value(SecretId=_SECRETS_MANAGER_ARN)
    return json.loads(resp["SecretString"])


def get_secrets() -> dict:
    if not _SECRETS_MANAGER_ARN:
        return _from_env()

    try:
        return _from_extension()
    except Exception:
        log.debug("Lambda Extension unavailable; falling back to SDK")
        return _from_sdk()


def _build_database_url(secrets: dict) -> str:
    """Ensambla `DATABASE_URL` desde las piezas de conexión.

    El password viaja percent-encoded: dentro de una URL es un tramo delimitado
    por `:` y `@`, así que cualquier carácter estructural lo parte. SQLAlchemy
    hace `unquote` al parsear, así que el driver recibe el literal.
    """
    host = os.environ.get("DB_HOST", "localhost")
    port = os.environ.get("DB_PORT", "5432")
    name = os.environ.get("DB_NAME", "fraud")
    user = os.environ.get("DB_USER", "fraud")
    password = secrets.get("db_password", "")

    if not password and _SECRETS_MANAGER_ARN:
        log.warning("secrets vacios: no se pudo leer el password de la base")

    local = host in ("localhost", "127.0.0.1", "0.0.0.0")
    sslmode = os.environ.get("DB_SSLMODE", "prefer" if local else "require")
    encoded = urllib.parse.quote(password, safe="")
    return (
        f"postgresql+psycopg://{user}:{encoded}@{host}:{port}/{name}"
        f"?sslmode={sslmode}"
    )


def load_secrets_into_env() -> None:
    _cargar_dotenv_al_env()
    secrets = get_secrets()

    mapping = {
        "GEMINI_API_KEY": secrets.get("gemini_api_key", ""),
        "ANTHROPIC_API_KEY": (
            secrets.get("anthropic_api_key", "")
            or secrets.get("opencode_api_key", "")
            or os.environ.get("OPENAI_API_KEY", "")
        ),
        "OPENAI_API_KEY": (
            secrets.get("opencode_api_key", "")
            or secrets.get("openai_api_key", "")
            or os.environ.get("OPENAI_API_KEY", "")
        ),
        "LANGSMITH_API_KEY": secrets.get("langsmith_api_key", ""),
    }
    for key, value in mapping.items():
        if value:
            os.environ.setdefault(key, value)

    if "DATABASE_URL" not in os.environ:
        os.environ["DATABASE_URL"] = _build_database_url(secrets)
        log.info(
            "DATABASE_URL ensamblado para %s:%s/%s",
            os.environ.get("DB_HOST", "localhost"),
            os.environ.get("DB_PORT", "5432"),
            os.environ.get("DB_NAME", "fraud"),
        )
