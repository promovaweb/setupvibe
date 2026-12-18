# Naming & Slogan Reference

Origin: Adapted from Brandfy `research-checklist.md` and `slogan-tests.md`
(informed by INPI Guia Básico, Manual de Marcas, Nice Classification, and WIPO
Making a Mark) on 2026-12-10 for Specsfy 2.0.

## Naming Screening Matrix (1–5 Scale + Vetoes)

| Criterion | Question |
| --- | --- |
| Alignment | Supports the strategy without requiring a long explanation? |
| Distinction | Stands apart from saturated category clichés? |
| Pronunciation | Target audience can read and repeat it effortlessly? |
| Spelling / Dictation | Survives being spoken aloud without recurring typos? |
| Memorability | Has sound, rhythm, or meaning that sticks? |
| Elasticity | Scales to new features, regions, or sub-brands? |
| Culture & Languages | Free of awkward or offensive meanings in target languages? |
| Digital Clarity | Domain, search results, and handles avoid operational confusion? |
| Indicative Protection | Free of obvious identical or phonetically similar marks in related classes? |

**Veto rule:** A plausible trademark conflict in a related activity or a severe
negative cultural meaning eliminates the candidate regardless of average score.

## Indicative Trademark & Availability Checklist

1. Confirm actual goods/services before selecting Nice Classification classes
   (45 classes total). Remember that class alone does not settle similarity—
   related activities can still conflict.
2. Search exact spellings, word roots, phonetic approximations, translations,
   and figurative overlaps in the relevant registry (INPI, USPTO, EUIPO, WIPO
   Global Brand Database).
3. Verify primary domain availability, top web search results, and priority
   social handles.
4. Test spoken pronunciation, phone dictation, pluralization, and icon/monogram
   reduction.
5. Log exact date, registry URL/name, Nice classes, query string, and observed
   result in `.specsfy/brand.json` under `naming.indicativeChecks`.
6. Always include the explicit disclaimer: indicative searches do not replace
   qualified legal review or official registry examination.

## Slogan Stress Tests

A useful slogan adds meaning to the name, sounds natural aloud, and stays true
beyond a single campaign. Check every candidate against:

- **Standalone clarity:** Understood without extra context?
- **Truth & proof:** Strictly backed by the current product/service?
- **Competitor swap test:** Would a competitor be able to use the exact same
  line unchanged? If yes, discard it.
- **Rhythm & pairing:** Sounds natural next to the brand name and alone?
- **Reduction:** Readable in headers, email signatures, and small lockups?
- **Translation & durability:** Holds up across target languages and over time?

Recommend `naming.slogan.enabled = false` whenever no candidate passes all six
tests cleanly.
