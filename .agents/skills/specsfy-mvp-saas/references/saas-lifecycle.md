# SaaS Customer Lifecycle

Origin: Adapted from MVPfy `mvpfy-saas/references/saas-lifecycle.md`
(2026-12-10) for Specsfy 2.0.

## Lifecycle Flow

```text
lead -> demo or signup -> account created -> onboarding
     -> first value (activation event) -> active subscription
     -> ongoing usage & support -> expansion, downgrade, pause, or cancellation
```

## Minimum Fields to Cover

- **Account & access:** owner role, member roles, invite mechanism, data
  isolation rule.
- **Onboarding & activation:** entry path (self-serve or assisted), required
  setup steps, concrete activation event, target time-to-value.
- **Subscription & billing:** plan structure pointer (`specsfy-mvp-pricing`),
  billing cycle, trial or free tier rules, payment collection (manual vs.
  automated), grace period / delinquency behavior, post-cancellation data
  retention.
- **Support & retention:** primary support channel, usage health signals,
  cancellation feedback capture, upgrade/downgrade trigger.
- **Manual processes allowed in v1.0:** each manual operation (e.g., manual
  tenant provisioning, manual plan switch, invoice links) must name its owner
  and response window.
