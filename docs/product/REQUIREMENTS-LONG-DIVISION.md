# MathHero 1.3 long division requirements

Prepared on 29 November 2026 from design chat `01a226e2-a181-79a2-bab6-57be9123193e`. The user subsequently authorized implementation using sequential Sol stages and coordinator review. The user decisions below are explicit; the recommended defaults are adopted by the coordinator for the 1.3 pilot. The user has not separately approved the sketches' controls, timing, or completed 816 ÷ 4 layout. Sketch navigation is not the product interaction.

## User decisions

- On 29 November 2026 the user approved a soft highlight for the current working column, enabled by default in MathHero 1.3 long division. The band runs from the active dividend place down to the current working row. The input field retains its own outline. The band follows the child's selection or bring-down, clears when the example is solved, and preserves eligibility for independent credit.
- On 29 November 2026 the user approved a thin bracket beneath the first two dividend digits when the child selects them together for the first step. Show it only after the child adds the second digit. Keep the working-column band one column wide at that second digit. Keep the bracket through the first subtraction and its check, then clear it when the child brings down the next digit. The bracket reflects the child's selection and preserves independent credit.

- Practice three-digit dividends divided by a single nonzero digit. Use the school corner layout shown in the discussion, with the dividend on the left, divisor at upper right and quotient immediately below the divisor.
- The child knows the algorithm and writes the intermediate calculations at school. Open directly on an independent exercise.
- Use exact division for this scope. Intermediate remainders occur during ordinary exact division. The final remainder must be zero. Decimal quotients and exercises with a nonzero final remainder are outside this scope.

## Recommended interaction defaults

- Add Division alongside Addition and Subtraction under the existing notebook card. From Child Home, the second tap starts or resumes the selected operation. Reuse the keypad, ES/RU localization, themes, pause and offline shell. Keep the existing parent gate and device-local PIN behavior.
- Issue a dividend from 100 to 999 and a divisor from 1 to 9. Group usual practice around divisors 2–9. Support division by 1 as an occasional simple exercise.
- Show the operands, corner and a blank first quotient cell. Start with the leftmost dividend digit available. When it is smaller than the divisor, let the child include the next digit by tapping it. Checking the first step uses the shortest leading block at least as large as the divisor. Do not require or insert a leading zero in the quotient.
- For each quotient digit, enter that digit, the product to subtract, and the remainder. Right-align each subtraction to the last dividend place consumed. Keep manual notes optional and editable. The app draws rules and aligns entries. It supplies no arithmetic values during independent work. Provide one explicit check per quotient digit, with no check between individual entries.
- Move focus to the product after entering a quotient digit. Allow one- or two-digit products, including zero. Tapping the remainder field ends a one-digit product; a two-digit product can move focus automatically. Move based on input capacity, never on matching the expected value. Allow direct field selection, replacement and erase before checking. On a small screen, retain the current row and keypad together and keep earlier work accessible.
- After a correct nonfinal step, the child taps the next unused dividend digit to bring it down next to the remainder. Preserve its original place. Show a neutral active field. A place cue, moving a chosen digit and a child's own marks do not count as an opened hint. Do not identify the required quotient digit in advance.
- Require an explicit quotient zero at an interior or final place. For the design pilot, use the same complete subtraction on a zero-quotient step: write zero in the quotient, subtract zero and retain the current remainder. Whether the child normally abbreviates this row in school remains unverified.
- On an incorrect check, preserve all entries, identify the first field to revisit (quotient digit, product, then remainder) and wait for Correct or Help. Correct focuses that field and permits replacement without retyping the other valid fields. A deliberately opened hint explains only the current calculation. Record hint exposure before displaying it.
- Commit a correct final check once. Give brief feedback and advance only while practice remains active. Restored correct feedback waits for deliberate continuation, consistent with existing column practice.

## Proposed examples and UX checks

| Example | Observable result |
| --- | --- |
| Working column in 816 ÷ 4 | With default settings, bringing down 1 highlights the tens column and leaves the tens cell of the quotient empty for the child's entry. Checking that step keeps the band on tens until the child brings down 6. The band then follows the units column while the full 16 stays legible. The completed example shows 204 with the band cleared. Verify in both light and dark themes and confirm that these actions record no hint. |
| 648 ÷ 3 | Enter quotient digits 2, 1, 6. After subtracting 3 from 4, bring down 8 next to the remaining 1 to obtain 18. |
| 156 ÷ 3 | Start with 1 selected and the first quotient cell empty. Selecting 5 draws a thin bracket under 15 and moves the band to tens. The child enters 5, subtracts 15 and writes 0 under the 5. After the check the bracket still spans 15. Bringing down 6 clears the bracket and moves the band to units. The child enters 2 and finishes with 52. Verify that the bracket is absent before selection, is legible in both themes, and records no hint. |
| 816 ÷ 4 | Start with 8. Enter quotient digit 2, subtract 8 and write 0. Bring down 1, leave the tens cell empty until the child enters 0, subtract 0 and write 1. Bring down 6 beside that 1 to make 16. Enter 4, subtract 16, write 0 and finish with 204. |
| 840 ÷ 4 | After quotient digits 2 and 1, bring down the last 0. Require a final quotient digit 0, accept 210 and preserve all three places on resume. |
| 100 ÷ 4 | Start with 10. Enter 2, subtract 8 and write 2. Bring down the final zero to make 20. If the last step contains 6, 20, 0, mark the quotient field on check. Correcting only 6 to 5 and checking again finishes at 25. |
| Interruption and import | Pause after bringing down 1 in 816 ÷ 4 and again after entering the quotient zero. Resume the precise phase, row, selection, typed digits, manual notes, pending bring-down and sticky help history after operation/mode switch, offline reopen, and full backup restore. Keep an explicitly typed zero distinct from a blank. |

## Recommended session and reporting defaults

- Pilot four examples per session. Start with an ordinary exact example. Sample both first-block lengths and examples with intermediate remainders, internal quotient zeros and trailing quotient zeros across sessions. Tag overlapping features; count each whole problem once. Revisit a missed feature on a fresh pair, separated by another exercise when possible.
- Use the existing column pilot's review gaps as initial parameters (24 hours, then 72 hours), with fresh pairs and different sessions/local days. Require independent evidence on multiple days before reporting durable progress. Four examples and the review gaps are adjustable design defaults.
- A submitted step has its own first-check result and subsequent checks. For whole-example first-check accuracy, count each problem once when the outcome is known: the first failed step check establishes a miss; completion with every step correct on its first check establishes a success. A partially solved example with only correct steps is pending. Report pending, skipped and ended-early outcomes distinctly. A step retry cannot erase a recorded miss.
- Count a completed exercise as independent only if all steps passed their first checks and no hint was opened. A helped first-pass solution can still be accurate. Record completion after correction separately, including when a hint was also used. Editing before a check does not cost first-check or independent credit. A repeatedly mismatched field describes observed entries, not the reason the child made them.
- Time only visible, active answering, including deliberate bring-down. Exclude pause, background, covered views, hints and feedback. Report active time descriptively within comparable examples. Use no multiplication speed threshold, achievements or mastery records for division.

## Compatibility and verification expectations

- On 29 November 2026 the user identified iPhone 13 as the minimum physical
  phone target, alongside iPad. Check both orientations. Retain 320 px as a
  narrow-layout regression check, separate from physical-device acceptance.

- Give division independent resumable records and a pure arithmetic/evidence model. Save all rows, selected first block, consumed places, active field/phase, checked steps, own marks, hint history and cumulative active time together. Retry and stale-tab ownership must not duplicate checks or overwrite newer drafts.
- Extend IndexedDB additively and include division in a new validated full backup. Import existing v1/v2/v3 backups using their original data scopes; preserve division records outside those scopes. Test upgrading an actual 1.2 database with existing sessions. Keep the device PIN local.
- Verify mathematical reconstruction for all supported exact operand pairs. Exercise touch, keyboard correction, localization, themes, offline resume, and parent reporting, including incomplete examples. Record browser checks separately from user checks on iPhone/iPad. Prototype navigation is design evidence only.
