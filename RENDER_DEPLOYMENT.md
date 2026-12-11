# Render demo deployment

This repository is a public coursework demo with one shared profile and no accounts. Do not enter real personal or health information.

## Blueprint settings

The render.yaml file defines a free Node.js web service. Render runs the existing test suite at build time, starts with the sample demo week, binds to 0.0.0.0, and checks /api/health.

The service uses /tmp/nutriquest.db and seeds demo data at every start. On Render's free plan the filesystem is ephemeral: data may reset after a restart or after the service idles. The service may spin down after 15 minutes without requests and can take about a minute to wake up. Visit the URL shortly before presenting.

## Create the service

1. In Render, choose New → Blueprint.
2. Connect the GitHub repository m7mdmustafa/Prototype_SE and select the main branch.
3. Review the service settings from render.yaml, then apply the Blueprint.
4. Wait for the deploy to finish and open the onrender.com URL.
5. Check the home page and /api/health.

No persistent disk is configured. Keeping SQLite data across restarts would require a paid persistent disk or migration to a hosted database.