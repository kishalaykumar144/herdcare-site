# HerdCare live integrations

## What works on GitHub Pages

Open **Live integrations** in the navigation. A compatible Bluetooth Health Thermometer can send readings to an animal selected in the dialog. Browser and device support vary. The GPS tracker supports browser location and compatible Bluetooth GPS devices. The openFDA lookup searches real US veterinary adverse-event reports. Reports are not proof of causation or treatment recommendations.

Aashu can answer supported questions from records stored in the current browser. Existing sample profiles and readings are demonstration data. Enter actual animal records before relying on them.

## Run the optional AI service locally

GitHub Pages serves static files and cannot run the AI service. On a trusted computer with Node.js 20 or newer, clone this repository and run `npm install` in the repository folder. Set the environment variable `GEMINI_API_KEY` using your local environment, then run `npm start`. Open http://localhost:3000. The page detects the local service and uses it when configured. The optional `GEMINI_MODEL` environment variable selects a model available to your provider account.

Aashu sends chat messages and the selected animal's record context to the configured service and model provider when you ask a question. Use only records you are authorized to share. Provider usage may incur charges. Keep the API key in the service environment.

The included service listens only on the local computer. A public multi-user deployment needs a separately operated backend, account and record storage, access controls, service monitoring and a privacy review. Configure its HTTPS chat endpoint in **Live integrations** only after confirming its data handling.

## Remaining integrations

Browser storage is local to each browser. Shared records, real veterinary clinic verification, marketplace transactions, automatic calls and SMS, background tracking, and vendor-specific fitness wearables require separate service or device integrations. The photo checker is an experimental heuristic and has no validated diagnostic model. Do not use it to diagnose or prescribe.
