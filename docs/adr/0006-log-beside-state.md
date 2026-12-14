# Logged data is a Log beside State, not list-valued State

What a student has measured (Rutherford's Measurements, Muons' Exposures with their Readings) lives in a Tool's **Log**, which sits beside State, and State stays single values: a number, a switch or a choice. Two Tools had started publishing these lists as State so that a later Activity could check the student's data. But every Attempt copies the whole State into the Report and autosave, and a log can grow to hundreds of rows in one sitting. Each State value is also a name in State expressions (ADR 0005) and a line in the Report Viewer. A list fits none of these.

## Considered Options

- **Widen State to JSON-safe lists:** the Tools wouldn't change. But the per-Attempt copy, the Viewer, the "Nothing changed" refusal and the expression language would each need list handling, and Reports would grow with Attempts × rows.
- **Scalar summaries only (a count or the last rate in State):** the framework would never see the rows, so no Activity could check them, and a reload would still lose them.

## Consequences

- **Contract:** a Tool instance may have at most one Log, `instance.log`, whose entries have fields the Tool describes. `serialize()` stays the Setup, so share links never carry the Log. The framework autosaves and restores the Log alongside `serialize()`.
- **Report:** each Part carries its Log once. An Attempt carries a copy only when its Task's Condition reads the Log, so a Log check can be rescored from what the Log held at Submit. These are optional fields within Report format version 1.
- **Checks:** State expressions never name the Log. Only a registered Condition type that declares it reads the Log gets to see it. For such a Task, a changed Log counts as a change for the "Nothing changed" refusal.
