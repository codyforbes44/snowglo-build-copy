declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    BUCKET?: R2Bucket;
    SNOWGLO_OWNER_EMAIL?: string;
    GOOGLE_CLIENT_ID?: string;
    GOOGLE_CLIENT_SECRET?: string;
    GOOGLE_REDIRECT_URI?: string;
    GOOGLE_SESSION_SECRET?: string;
    SITE_URL?: string;
    XAI_API_KEY?: string;
    BFL_API_KEY?: string;
    HOTAPI_KEY?: string;
    FAL_KEY?: string;
    ZERNIO_API_KEY?: string;
    COMFY_API_KEY?: string;
    FIRECRAWL_API_KEY?: string;
  }
}
