"""Factory de proveedor LLM configurable por entorno (D10).

- **Dev** (`LLM_PROVIDER=openai-compatible`): el endpoint `ANTHROPIC_API_BASE`
  apunta a `https://opencode.ai/zen/go/v1`, que sirve una API compatible con
  OpenAI. Se usa `ChatOpenAI` con `base_url` + `api_key` + modelo.
- **Despliegue** (`LLM_PROVIDER=anthropic`): la misma factory apunta a la API
  real de Claude con `ChatAnthropic`.

Los prompts y los esquemas de salida estructurada **no cambian** entre
entornos: solo cambia el cliente. Los embeddings siempre usan Gemini
(`EMBEDDING_MODEL`/`EMBEDDING_DIM`).
"""

from src.config.settings import settings


def build_llm(
    model: str | None = None,
    provider: str | None = None,
    reasoning_effort: str | None = None,
    temperature: float | None = None,
):
    """Construye el cliente de chat según el proveedor y modelo solicitados.

    Los parámetros explícitos permiten que el harness compare modelos sin
    mutar el `.env` ni reiniciar el proceso. El proveedor por defecto conserva
    el comportamiento del runtime; las evaluaciones OpenCode usan
    `provider="openai-compatible"` y `reasoning_effort="high"`.
    """
    selected_provider = provider or settings.llm_provider
    if selected_provider == "anthropic":
        from langchain_anthropic import ChatAnthropic

        return ChatAnthropic(
            model=model or settings.anthropic_model or "claude-sonnet-4-5",
            api_key=settings.anthropic_api_key,
            base_url=settings.anthropic_api_base,
            temperature=0.0 if temperature is None else temperature,
            max_retries=2,
            timeout=60,
        )

    # openai-compatible (dev): opencode sirve el protocolo de OpenAI.
    from langchain_openai import ChatOpenAI

    return ChatOpenAI(
        model=model or settings.opencode_model or settings.anthropic_model or "qwen3.6-plus",
        api_key=settings.openai_api_key or settings.anthropic_api_key,
        base_url=settings.openai_api_base or settings.anthropic_api_base,
        temperature=0.0 if temperature is None else temperature,
        max_retries=2,
        timeout=60,
        reasoning_effort=reasoning_effort,
    )


def build_embeddings():
    """Cliente de embeddings (Gemini, `EMBEDDING_MODEL`/`EMBEDDING_DIM`).

    `EMBEDDING_DIM=3072` es la dimensión **nativa** de `gemini-embedding-2`.
    No se trunca: pgvector no permite índices HNSW/IVFFlat por encima de 2000
    dimensiones, así que a 3072 la búsqueda es un scan coseno secuencial (exacto)
    —suficiente para un corpus de 11 políticas (D8).
    """
    from langchain_google_genai import GoogleGenerativeAIEmbeddings

    return GoogleGenerativeAIEmbeddings(
        model=settings.embedding_model,
        google_api_key=settings.gemini_api_key,
        output_dimensionality=settings.embedding_dim,
    )
