# Long division practice and evidence

MathHero 1.3.0 practices exact division with a dividend from 100 through 999
and a divisor from 1 through 9. The practice assumes the child has learned
the school corner method. Each session opens with an ordinary independent
example and presents four examples when completed. The selector varies
starting block length, intermediate remainders and quotient zeros. It
occasionally includes division by 1 and can revisit a missed feature with
different operands after another exercise.

## What the child works out

The leftmost digit starts the first block. If it is smaller than the divisor,
the child taps the second digit to make a two-digit block. Each check covers
the selected first block when applicable and the three written entries for
that step. The child chooses a quotient digit, writes its product with the
divisor and subtracts that product to obtain the remainder. After a correct
nonfinal check, the child taps the next dividend digit to bring it down
beside the remainder.

For example, in `816 ÷ 4` the child writes `2`, subtracts `8` and writes
`0`. After bringing down `1`, the child writes `0` in the tens place of the
quotient, subtracts `0` and keeps the remainder `1`. Bringing down `6`
gives `16`. The final entries are `4`, `16` and `0`, yielding `204`.
For `156 ÷ 3`, the child first selects `15`, subtracts `15` and writes
`0` before bringing down `6`. In a two-digit start the quotient begins
directly with its first nonzero digit. An internal or final zero takes a
whole written step.

The working-column band follows the child's selection or bring-down.
The bracket reflects the child's selected two-digit starting block. Optional
dots are the child's notes. All three preserve independent credit. A failed
check points to the first mismatched item and keeps the written entries.
Correct lets the child edit the work. Opening Help records exposure and
shows the current calculation. Editing before a check preserves first-check
and independent credit.

## Reading the parent report

| Evidence | How it is counted |
| --- | --- |
| First-check accuracy | Successes divided by examples with a known first result. The first failed step establishes an example-level miss. Passing every step on its first check establishes success at completion. Partial passes alone leave the result pending. |
| Independent | A completed example in which every step passed its first check and no hint opened. |
| Corrected | A completed example with at least one failed check. |
| Help | An example where the child opened an explanation. It can overlap with first-check success or correction. |
| Unfinished | History distinguishes open examples, skipped examples and work left unsolved when a session ended early. |
| Active time | Visible answering and deliberate bring-down. Pause, background time, covered views, help and feedback are excluded. Medians group comparable independent completions. |

The two starting-block groups partition examples. Intermediate remainders,
internal quotient zeros and trailing quotient zeros are overlapping features.
A field that repeatedly mismatches shows what the child entered. The values
and retry sequence in history can guide a conversation about the work.

A current retained review requires two independent fresh solutions on different
days and in different sessions, then another independent fresh solution issued
after a qualifying gap. The pilot uses a minimum of 24 hours for the first
review and 72 hours once retained evidence exists. A later first-check miss
clears current support for the affected features. Earlier dated reviews remain
visible in history. Division evidence is separate from multiplication mastery,
speed thresholds and rewards.

See the [child guide](../user/CHILD_GUIDE.md#long-division),
[parent guide](../user/PARENT_GUIDE.md#long-division) and
[engine contract](../architecture/LONG-DIVISION.md).
