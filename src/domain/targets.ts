import type { CompanyTarget } from "./types.js";

export const DEFAULT_TARGETS: readonly CompanyTarget[] = [
  // Greenhouse (8)
  { name: "Stripe", slug: "stripe", provider: "greenhouse", boardUrl: "https://stripe.com/jobs/search" },
  { name: "Anthropic", slug: "anthropic", provider: "greenhouse", boardUrl: "https://www.anthropic.com/careers" },
  { name: "Figma", slug: "figma", provider: "greenhouse", boardUrl: "https://www.figma.com/careers" },
  { name: "Databricks", slug: "databricks", provider: "greenhouse", boardUrl: "https://www.databricks.com/company/careers" },
  { name: "Discord", slug: "discord", provider: "greenhouse", boardUrl: "https://discord.com/careers" },
  { name: "Vercel", slug: "vercel", provider: "greenhouse", boardUrl: "https://vercel.com/careers" },
  { name: "Cloudflare", slug: "cloudflare", provider: "greenhouse", boardUrl: "https://www.cloudflare.com/careers" },
  { name: "Duolingo", slug: "duolingo", provider: "greenhouse", boardUrl: "https://careers.duolingo.com" },
  // Ashby (9)
  { name: "OpenAI", slug: "openai", provider: "ashby", boardUrl: "https://openai.com/careers" },
  { name: "Linear", slug: "linear", provider: "ashby", boardUrl: "https://linear.app/careers" },
  { name: "Notion", slug: "notion", provider: "ashby", boardUrl: "https://www.notion.so/careers" },
  { name: "Ramp", slug: "ramp", provider: "ashby", boardUrl: "https://ramp.com/careers" },
  { name: "Replit", slug: "replit", provider: "ashby", boardUrl: "https://replit.com/site/careers" },
  { name: "Perplexity", slug: "perplexity", provider: "ashby", boardUrl: "https://www.perplexity.ai/hub/careers" },
  { name: "Hightouch", slug: "hightouch", provider: "ashby", boardUrl: "https://hightouch.com/careers" },
  { name: "Vanta", slug: "vanta", provider: "ashby", boardUrl: "https://www.vanta.com/company/careers" },
  { name: "Plaid", slug: "plaid", provider: "ashby", boardUrl: "https://plaid.com/careers" },
  // Lever (3)
  { name: "Palantir", slug: "palantir", provider: "lever", boardUrl: "https://www.palantir.com/careers" },
  { name: "Spotify", slug: "spotify", provider: "lever", boardUrl: "https://www.lifeatspotify.com/jobs" },
  { name: "Wealthfront", slug: "wealthfront", provider: "lever", boardUrl: "https://www.wealthfront.com/careers" },
];
