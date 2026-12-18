# Audience and Role Map

Origin: Adapted from MVPfy `mvpfy-audience/references/audience-map.md`
(2026-12-10) for Specsfy 2.0.

## Audience and Buying Roles

| Role | Guiding question |
| --- | --- |
| Broad market | Which larger category does the product belong to? |
| Priority segment | Which specific group feels the pain most often and can be reached first? |
| Daily user | Who operates the software day to day? |
| Account owner | Who creates and administers the account or workspace? |
| Buyer | Who compares options and approves the purchase? |
| Payer | Who actually pays the invoice or subscription? |
| Beneficiary | Who benefits from the output without logging in? |

## System Roles (for Screen Map and Permissions)

List each role that logs in or interacts via public links (for example:
`admin`, `operator`, `member`, `guest` / `public_client`) with:

- role identifier;
- who it represents;
- what it must accomplish in v1.0;
- what it must never see or modify.

## Actionable Persona Fields

Each persona (maximum 3) records:

- `name`: descriptive label (e.g., "Clinic Receptionist", not fictional fluff);
- `role`: product, buyer, or marketing;
- `context`: operational environment and constraints;
- `need`: primary job to get done;
- `workaround`: how they handle it today;
- `objection`: main reason to resist switching;
- `trigger`: event that prompts looking for a solution;
- `channel`: where they discover or evaluate tools;
- `language_cues`: concrete terms they use.
