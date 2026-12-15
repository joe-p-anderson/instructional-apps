# 06: Collector readings

Spec: [spec.md](../spec.md)

**What to build:** A student reads the current from the needle, types it and records it with the collector's position, builds a short table across voltages, removes mistakes, copies it for the lab report, and finds it still there after a reload.

**Blocked by:** 05 (The nickel lobe)

**Status:** ready-for-agent

- [ ] Record adds a Collector reading with its number, voltage, angle, azimuth and the current the student typed. A blank, or a value off the dial, is refused with a hint.
- [ ] Record is locked during a sweep.
- [ ] The readings are in their own Display tab.
- [ ] Rows can be deleted.
- [ ] Copy CSV gives a header and one row per Collector reading, with an engine-level test.
- [ ] The readings are the Mode's Log, not State (ADR 0006). A reload restores them, and a share link leaves them out.
- [ ] The maximum pointer is not saved.
- [ ] The e2e test covers record, delete and reload.
