# MathHero 1.3.0 physical iPhone and iPad acceptance

Physical results are pending as of 29 November 2026 (Europe/Paris).
The minimum phone target is iPhone 13. Check iPhone and iPad in portrait and
landscape in the installation the child uses. Record the model, OS version,
Safari or Home Screen mode, date and any issue. Browser emulation and local
candidate verification are tracked in the [release handoff](stages/division-05-release.md).

| Device | Portrait | Landscape |
| --- | --- | --- |
| iPhone 13 or newer | Pending | Pending |
| iPad | Pending | Pending |

1. Check [GitHub Releases](https://github.com/DmitryGaravsky/MathHero/releases)
   and [deployment CI](https://github.com/DmitryGaravsky/MathHero/actions/workflows/deploy.yml), then follow the
   [update instructions](user/SETTINGS.md#apply-an-update). If updating, keep
   the existing installation and verify that its PIN, preferences and
   available multiplication, addition and subtraction drafts carry over.
2. From Home, open the notebook and tap Division. In both orientations,
   enter a quotient digit, product and remainder with the keypad. Check the
   step and tap the next digit to bring it down. Try both themes and switch
   between Spanish and Russian. Check that the working area and keypad remain
   usable and that saved earlier rows are accessible.
3. Use generated examples. When a two-digit start appears, select the second
   digit and check that the bracket stays until bring-down. When a quotient
   zero appears, write it explicitly. Try a wrong check, Correct and
   optional Help, and confirm the draft stays visible.
4. Save a partial example with a mark and a typed digit. After the installed
   app reports offline readiness, close it, enable airplane mode and reopen
   from the same icon. Resume the same example and complete a check offline.
   Open the Division parent report and expand a session. Confirm that the
   attempts and any opened help appear. Switch to another operation report and
   back using the operation links, including in phone landscape.
5. Export a v4 backup if you want a portable copy. Any optional restore testing
   should use a disposable installation. The checklist works with existing
   history and ordinary generated exercises.

The exact `648 ÷ 3`, `156 ÷ 3`, `816 ÷ 4`, `840 ÷ 4` and `100 ÷ 4`
scenarios are covered by [browser automation](development/TESTING.md).
Report any generated case you could not exercise. The
[1.2 sign-off](DEVICE-ACCEPTANCE-1.2.md) and [1.1 sign-off](DEVICE-ACCEPTANCE.md)
retain their original dates and scope.
