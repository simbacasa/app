# Local SimbaCasa source reconciliation

The original local checkout at `235b32b` was compared with GitHub staging `b23d601`, release candidate `4faabe1` and the saved-draft review branches at `573d063` and `71508e9`. The two draft review branches remain separate from this audit. Staging’s newer commit includes city search, AI-assisted publishing and dependency updates.

| Finding | Paths | Handling |
| --- | ---: | --- |
| Exact content on a current branch or draft review branch | 249 | Already available on GitHub |
| Local file version found in earlier branch history | 111 | Keep the newer implementation |
| Local version differs from the compared revisions and history | 28 | Reviewed separately |
| Total source, documentation and application asset paths | 388 | Preserved in the local recovery commit |

The 28 paths include two changes worth carrying forward on the current staging baseline. The collaborator guidance describes the existing approval process for overwriting a collaborator’s work. A regression test covers returns from the post editor to the listing, My Posts and the originating profile. All nine tests in the navigation suite passed after rebasing onto `b23d601`.

The other differences are preserved in local recovery commit `d9dace9` on `recovery/local-source-235b32b`, together with the rest of the 388 source paths. The original checkout, index and branch remain intact. The recovery commit is a historical snapshot for extracting individual changes and is unsuitable for deployment.

- Old publishing and guide variants would remove the cover-photo minimum or replace approved declaration, publishing typography and guide interactions.
- Old Telegram and Search Alert variants would restore posting opt-ins or delivery restrictions and remove newer support emails, alert consent and matching behaviour.
- Old city and flexible-search code would replace the newer city lookup, pricing, matching and offer edit flows.
- The remaining design variants and local audit notes are historical review material. The recovery copy retains the sticker comparison page without introducing it as a new hosted route.

Local screenshot galleries, attachments, handoff exports and dependency copies outside the application source paths stayed in the original checkout. They were excluded from the recovery commit and from GitHub. No migration settings, deployment branches or hosted data changed.
