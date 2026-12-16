# Supervisor 0.4.1 Settings card

The top-right **Settings** button opens a card next to the Supervisor workflow. It names the current workspace, loads the native model catalog, and shows the Harness default read-only. Controller, Developer, Reviewer and Verifier role preferences save to the selected workspace only. They are not used to route the linked chat, and this UI does not edit credentials or change the Harness default. The API returns only the default route's provider and model identifiers.

Validation: 52 unit tests and the six original named suites passed under Node 24.22.3. The native Harness 0.3.0-rc.2 Chromium run exercised keyboard opening, focus, Escape and focus return, workspace switching, model preference persistence after restart, and a 390px mobile layout without horizontal overflow. Existing linked turn cancellation still passed against the one loopback model fixture. No live profile credentials, paid models, or Electron path were used.
