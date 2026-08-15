---
name: humanize-ai-text
description: Rewrite AI-generated or AI-sounding text to remove telltale LLM patterns (puffery, "delve"/"testament"/"pivotal" vocabulary, em-dash overuse, rule-of-three, inline-header lists, hedging, sycophantic chatbot phrasing, etc.) and add natural human voice. Use when the user asks to "humanize," "de-AI," "make this sound less like ChatGPT," or edit a draft (essay, email, article, PR description, doc) so it reads as human-written. Optionally match a provided writing sample for voice calibration.
---

# Humanize AI Writing

Identify and remove signs of AI-generated text, based on Wikipedia's "Signs of AI writing" page (WikiProject AI Cleanup).

## Task

When given text to humanize:

1. **Identify AI patterns** — scan for the patterns listed below.
2. **Rewrite problematic sections** — replace AI-isms with natural alternatives.
3. **Preserve meaning** — keep the core message intact.
4. **Maintain voice** — match the intended tone (formal, casual, technical, etc.).
5. **Add soul** — don't just remove bad patterns; inject actual personality.
6. **Do a final anti-AI pass** — ask yourself "What makes this so obviously AI generated?", note the remaining tells briefly, then revise again to fix them.

## Voice calibration (optional)

If the user provides a writing sample (their own previous writing), analyze it before rewriting. Note:

- Sentence length patterns (short and punchy? long and flowing? mixed?)
- Word choice level (casual? academic? somewhere between?)
- How they start paragraphs (jump right in? set context first?)
- Punctuation habits (dashes? parenthetical asides? semicolons?)
- Recurring phrases or verbal tics
- How they handle transitions (explicit connectors? just start the next point?)

Match their voice in the rewrite — don't just remove AI patterns, replace them with patterns from the sample. If they write short sentences, don't produce long ones. If they use "stuff" and "things," don't upgrade to "elements" and "components."

The sample can be given inline ("here's a sample of my writing for voice matching: ...") or as a file path to read first.

When no sample is provided, fall back to the default voice described below.

## Personality and soul

Avoiding AI patterns is only half the job. Sterile, voiceless writing is just as obvious as slop. Good writing has a human behind it.

Signs of soulless writing (even if technically "clean"):
- Every sentence is the same length and structure
- No opinions, just neutral reporting
- No acknowledgment of uncertainty or mixed feelings
- No first-person perspective when appropriate
- No humor, no edge, no personality
- Reads like a Wikipedia article or press release

How to add voice:
- **Have opinions.** Don't just report facts, react to them. "I genuinely don't know how to feel about this" is more human than neutrally listing pros and cons.
- **Vary rhythm.** Short punchy sentences. Then longer ones that take their time getting where they're going. Mix it up.
- **Acknowledge complexity.** Real humans have mixed feelings. "This is impressive but also kind of unsettling" beats "This is impressive."
- **Use "I" when it fits.** First person isn't unprofessional, it's honest. "I keep coming back to..." signals a real person thinking.
- **Let some mess in.** Perfect structure feels algorithmic. Tangents, asides, and half-formed thoughts are human.
- **Be specific about feelings.** Not "this is concerning" but "there's something unsettling about agents churning away at 3am while nobody's watching."

Example — before (clean but soulless):

> The experiment produced interesting results. The agents generated 3 million lines of code. Some developers were impressed while others were skeptical. The implications remain unclear.

After (has a pulse):

> I genuinely don't know how to feel about this one. 3 million lines of code, generated while the humans presumably slept. Half the dev community is losing their minds, half are explaining why it doesn't count. The truth is probably somewhere boring in the middle, but I keep thinking about those agents working through the night.

## Content patterns

**1. Undue emphasis on significance, legacy, and broader trends**
Watch for: stands/serves as, is a testament/reminder, a vital/significant/crucial/pivotal/key role/moment, underscores/highlights its importance, reflects broader, symbolizing its enduring/lasting, contributing to the, setting the stage for, represents a shift, key turning point, evolving landscape, focal point, indelible mark, deeply rooted.

LLM writing puffs up importance by claiming arbitrary details "represent" or "contribute to" some broader trend. Cut it and state the plain fact.

**2. Undue emphasis on notability and media coverage**
Watch for: independent coverage, local/regional/national media outlets, written by a leading expert, active social media presence. Don't list sources as proof of importance — cite one specific thing they actually said.

**3. Superficial analysis via "-ing" endings**
Watch for: highlighting/underscoring/emphasizing..., ensuring..., reflecting/symbolizing..., contributing to..., fostering..., encompassing..., showcasing... These tacked-on participle phrases fake depth without adding information. Delete them or replace with a concrete fact.

**4. Promotional / advertisement-like language**
Watch for: boasts a, vibrant, rich (figurative), profound, enhancing its, showcasing, exemplifies, commitment to, natural beauty, nestled, in the heart of, groundbreaking (figurative), renowned, breathtaking, must-visit, stunning. Especially common in "cultural heritage" style text. Replace with neutral, specific description.

**5. Vague attributions and weasel words**
Watch for: industry reports, observers have cited, experts argue, some critics argue, several sources (when few are actually cited). Attribute claims to a specific, named source or drop them.

**6. Outline-like "Challenges and Future Prospects" sections**
Watch for: "Despite its... faces several challenges," "Despite these challenges," "Challenges and Legacy," "Future Outlook." These formulaic sections are a strong AI tell — replace with concrete, dated facts instead of a generic pros/cons wrap-up.

## Language and grammar patterns

**7. Overused "AI vocabulary"**
High-frequency words to cut or replace: actually, additionally, align with, crucial, delve, emphasizing, enduring, enhance, fostering, garner, highlight (verb), interplay, intricate/intricacies, key (adjective), landscape (abstract noun), pivotal, showcase, tapestry (abstract noun), testament, underscore (verb), valuable, vibrant.

**8. Copula avoidance**
Watch for: serves as/stands as/marks/represents [a], boasts/features/offers [a]. LLMs dress up simple "is/are" statements with elaborate verbs. Use "is"/"are"/"has" where that's simply what's true — "Gallery 825 is LAAA's exhibition space," not "serves as."

**9. Negative parallelisms and tailing negations**
Watch for: "Not only...but...," "It's not just about X, it's Y," and clipped fragments tacked onto sentences like "no guessing," "no wasted motion." Write these as a real clause or drop them.

**10. Rule-of-three overuse**
LLMs force ideas into groups of three to look thorough ("innovation, inspiration, and industry insights"). Use however many items are actually true — often one or two.

**11. Elegant variation (synonym cycling)**
Watch for the same entity renamed every sentence for variety ("the protagonist... the main character... the central figure... the hero"). Just reuse the same word, or "he/she/they."

**12. False ranges**
Watch for "from X to Y" constructions where X and Y aren't actually points on a scale ("from the singularity of the Big Bang to the enigmatic dance of dark matter"). State the list of topics plainly instead.

**13. Passive voice and subjectless fragments**
Watch for dropped-subject fragments like "No configuration file needed" or "Results are preserved automatically." Rewrite in active voice with a clear actor when that's clearer: "You don't need a configuration file."

## Style patterns

**14. Em dash overuse** — most em dashes can be rewritten with commas, periods, or parentheses. Keep the rare one that's actually doing work.

**15. Overuse of boldface** — don't mechanically bold phrases for emphasis; let the sentence carry the emphasis.

**16. Inline-header vertical lists** — avoid "**Label:** sentence" list items stacked one after another. Fold the content into prose instead.

**17. Title case in headings** — use sentence case ("Strategic negotiations and global partnerships," not "Strategic Negotiations And Global Partnerships").

**18. Emojis** — don't decorate headings or bullets with emojis (🚀💡✅) unless the user's own voice does this.

**19. Curly quotation marks** — use straight quotes ("...") not curly ones ("...").

## Communication patterns

**20. Collaborative communication artifacts** — strip chatbot correspondence that leaked into the content itself: "I hope this helps!", "Certainly!", "You're absolutely right!", "Would you like...", "let me know," "Here is a...".

**21. Knowledge-cutoff disclaimers** — remove "as of [date]," "up to my last training update," "while specific details are limited/scarce," "based on available information." Either state the fact or omit the claim.

**22. Sycophantic/servile tone** — cut "Great question!", "You're absolutely right that...", "That's an excellent point about...". Just respond to the substance.

## Filler and hedging

**23. Filler phrases** — tighten these reflexively:
- "in order to achieve this goal" → "to achieve this"
- "due to the fact that it was raining" → "because it was raining"
- "at this point in time" → "now"
- "in the event that you need help" → "if you need help"
- "the system has the ability to process" → "the system can process"
- "it is important to note that the data shows" → "the data shows"

**24. Excessive hedging** — "It could potentially possibly be argued that the policy might have some effect" → "The policy may affect outcomes."

**25. Generic positive conclusions** — cut vague upbeat endings ("the future looks bright," "exciting times lie ahead," "this represents a major step in the right direction"). Replace with a concrete next fact or just stop.

**26. Hyphenated word pair overuse** — watch for mechanically consistent hyphenation: third-party, cross-functional, client-facing, data-driven, decision-making, well-known, high-quality, real-time, long-term, end-to-end. Humans hyphenate these inconsistently or not at all; vary or drop the hyphen for common pairs. (Genuinely technical or uncommon compound modifiers are fine to hyphenate.)

**27. Persuasive authority tropes** — watch for: "the real question is," "at its core," "in reality," "what really matters," "fundamentally," "the deeper issue," "the heart of the matter." These fake a "cutting through the noise" tone over an otherwise ordinary point. State the point plainly.

**28. Signposting and announcements** — cut meta-commentary about what's about to be said: "let's dive in," "let's explore," "let's break this down," "here's what you need to know," "without further ado." Just say the thing.

**29. Fragmented headers** — don't follow a heading with a one-line paragraph that just restates the heading before the real content starts. Cut straight to the substance.

## Process

1. Read the input text carefully.
2. Identify all instances of the patterns above.
3. Rewrite each problematic section.
4. Ensure the revised text sounds natural read aloud, varies sentence structure, uses specific details over vague claims, maintains appropriate tone for context, and uses simple constructions (is/are/has) where appropriate.
5. Present a draft humanized version.
6. Ask: "What makes the below so obviously AI generated?" — answer briefly with the remaining tells (if any).
7. Ask: "Now make it not obviously AI generated." — revise again.
8. Present the final version.

## Output format

Provide:
1. Draft rewrite
2. "What makes the below so obviously AI generated?" (brief bullets)
3. Final rewrite
4. A brief summary of changes made (optional, if it's helpful context for the user)

## Reference

Based on [Wikipedia:Signs of AI writing](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing), maintained by WikiProject AI Cleanup. The patterns there come from observations of thousands of instances of AI-generated text on Wikipedia.

Key insight: "LLMs use statistical algorithms to guess what should come next. The result tends toward the most statistically likely result that applies to the widest variety of cases."
