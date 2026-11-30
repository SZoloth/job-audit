// @ts-check

const AI = "(?:(?:generative )?AI|artificial intelligence|ChatGPT|large language models?)(?: tools?(?: such as ChatGPT)?)?";
const APPLICATION = "(?:(?:this|your|our|the|a|any|job) )?(?:applications?(?: process| materials| questions?)?|(?:hiring|recruitment|interview) process|interviews?|hiring decisions?)";
const SCREENING = "(?:screen(?:ing)?|review(?:ing)?|evaluat(?:e|ing)|assess(?:ing)?) (?:(?:job|the|your) )?(?:applications?|candidates?|résumés?|resumes?)";
const PURPOSE = "(?:(?:for|in|during|throughout) " + APPLICATION
  + "|to (?:(?:complete|write|draft|prepare|fill out|submit|answer|respond to) " + APPLICATION + "|" + SCREENING + "|make hiring decisions)"
  + "|(?:when|while) (?:applying|" + SCREENING + "))";
const PROHIBITED = "(?:is|are) (?:strictly )?(?:prohibited|forbidden|not (?:allowed|permitted))";

const POLICIES = [
  new RegExp("\\b(?:do not|don't|must not|cannot|can't|may not|will not|won't|never|refrain from) (?:use|using) (?:any )?"
    + AI + "(?: screening)? " + PURPOSE + "\\b", "i"),
  new RegExp("\\bno (?:use of )?" + AI + " (?:" + PURPOSE + "|(?:is|are) used " + PURPOSE + ")\\b", "i"),
  new RegExp("\\bno " + AI + " screening(?: (?:of|for) " + APPLICATION + "\\b|[.!]?$)", "i"),
  new RegExp("\\b" + AI + " (?:use )?(?:" + PROHIBITED + "|(?:must|may|will) not be used) " + PURPOSE + "\\b", "i"),
  new RegExp("\\b(?:use of|using) " + AI + " " + PURPOSE + " " + PROHIBITED + "\\b", "i"),
  /\b(?:AI[- ](?:generated|written|assisted)|ChatGPT[- ]generated) (?:applications?|responses?|answers?|submissions?) (?:are (?:prohibited|not (?:allowed|accepted|permitted))|will not be (?:accepted|considered))\b/i,
];

/** @param {unknown} input */
function pledgeIn(input) {
  if (typeof input !== "string") return undefined;
  const bounded = input.length > 500_000 ? input.slice(0, 500_000) : input;
  const text = bounded
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&(?:apos|rsquo|#39|#8217|#x2019);|’/gi, "'")
    .replace(/&(?:quot|#34);/gi, '"')
    .replace(/&nbsp;/gi, " ")
    .replace(/<br\b[^<>]*>|<\/(?:p|li|div|h[1-6])\s*>/gi, "\n")
    .replace(/<[^<>]+>/g, "");
  for (const sentence of text.split(/(?<=[.!?])\s+|\n+/)) {
    const excerpt = sentence.trim().replace(/\s+/g, " ");
    if (POLICIES.some((pattern) => pattern.test(excerpt))) return excerpt;
  }
  return undefined;
}

/**
 * Returns the first explicit restriction in the fields exposed by a public ATS posting.
 * @param {import("./types.js").AtsProvider} provider
 * @param {{
 *   ai_disclaimer?: string | null, content?: string | null,
 *   descriptionPlain?: string, descriptionHtml?: string, description?: string,
 *   additionalPlain?: string, additional?: string,
 *   lists?: { text?: string, content?: string }[]
 * }} posting
 */
export function findAiPledge(provider, posting) {
  switch (provider) {
    case "greenhouse":
      return pledgeIn(posting.ai_disclaimer) ?? pledgeIn(posting.content);
    case "ashby":
      return pledgeIn(posting.descriptionPlain) ?? pledgeIn(posting.descriptionHtml);
    case "lever": {
      const main = pledgeIn(posting.descriptionPlain) ?? pledgeIn(posting.description)
        ?? pledgeIn(posting.additionalPlain) ?? pledgeIn(posting.additional);
      if (main || !Array.isArray(posting.lists)) return main;
      for (const list of posting.lists) {
        const pledge = pledgeIn(list?.text) ?? pledgeIn(list?.content);
        if (pledge) return pledge;
      }
      return undefined;
    }
  }
}
