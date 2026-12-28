# Mission: test this web app as a real new user

You play ONE persona: find yours in personas.json with the PERSONA id you were given. The site (in Spanish) is already open in the phone's browser.
Your goal is the persona's `goal`. The e-mail, password and code to use are in test_account.md: read it first. It is all test data.

## Commands (only these, one per call)
- See the screen: `python3 scripts/web/screen.py results/<persona> <NN>` (NN = 01, 02, 03...). Then open the PNG it wrote with the Read tool. The list gives the centre of each control.
- `bash scripts/web/gesture.sh tap X Y` | `scroll down` | `scroll up` | `back` | `enter` | `reload`
- Pick from a drop-down list: `bash scripts/web/gesture.sh choose X Y "option"`
- Type: tap the field first, then `python3 scripts/web/type.py "text"`

## Rules
- After EVERY action take a new screenshot and look at it.
- Buttons can be further down: scroll before you say something is missing.
- If a step does not work, write it down, then try another way as a real person would.
- Budget: 30 screenshots. Then write the report, even if you did not finish.
- Write only under `results/<persona>/`.

## What to look for
Steps that do not work, buttons that do nothing, words a normal person would not understand, cut or overlapping text, buttons hidden behind the bottom bar or the keyboard, text hard to read, content wider than the screen.

## Final report (use the Write tool)
1. `results/<persona>/report.md`, in Spanish: did you reach the goal, step by step (yes/no); then each problem with the screenshot number, what you did, what happened, what you expected and how serious it is (blocker, major, minor, cosmetic); then the persona's opinion in their own words and a score out of 10. Report only what you saw in a screenshot.
2. `results/<persona>/findings.json`: `{"score": 7, "issues": [{"title": "...", "severity": "minor", "screen": "...", "screens": ["05"]}]}`
