# Bug hunt before the first npm release

Found on `main` at `4680d54`: 85 bugs, 10 blockers, 39 major and 36 minor. All of them are fixed, and their regression
tests are in the normal test files.

# Bug hunt on the published 0.1.0

Found in the code of the first release. Everything found and confirmed by a failing test is fixed, for 0.1.1, and the
regression tests are in the normal test files. What was seen only here and there is in the list below. The user-visible
fixes are in the [changelog](CHANGELOG.md).

# Third round: what was left open

The gaps of the two hunts and what they had only suspected, each checked with a test. The ones that were real are fixed,
for 0.1.1.

## Known gaps, not fixed

- While the focus is inside a field, a value that the person passed through and that the application never wrote back
  is taken for a late echo for ten seconds after the last delivery. So an answer that takes longer replaces what was
  typed since, except an empty one, which stays ignored: erasing would lose what is being typed. Leaving the field or
  sending the form with Enter also ends the wait.
- WebKit 17.0 and 17.4: the list of the Tag Input closes as soon as it opens. The cause was not found, and these
  versions cannot be run by the tests.
- Signature Input, since 0.1.2: a `--lu-signature-background` changed while it is on the page shows only when the
  signature is drawn again, as after a stroke or a change of an option. The ink was already so.

## Not tested

No defect is known in these. They need a real device, and nobody has checked them yet.

- Phones: the on-screen keyboard with its suggestions, the camera application opened by the Attachment Input, and a
  signature made with a pen. One made with a finger was seen to work on a Galaxy S22, in the browser of Samsung with its
  dark mode.
- Safari on an iPhone. The tests run in WebKit, which is close to it but not the same.
- Screen readers, such as TalkBack, VoiceOver and NVDA.
