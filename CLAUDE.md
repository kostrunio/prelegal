# Prelegal Project
## Overview
This is a SaaS product to allow users to draft legal agreements based on templates in the template directory. The user can carry AI chat in order to establish what document they want and how to fill the fields. The acailable documents are covered in the catalog.json file in the project root, included here:

@catalog.json

Before we start: the initial implementation is a frontend-only prototype that only supports the Mutual NDA document with no AI chat.

## Development process

When instructed to build a feature:
1. Use your Atlassian tools to read the feature instructions from Jira
2. Develop the feature - do not skip any step from the feature-dev 7 step process
3. Thoroughly test the feature with unit tests and integration tests and fix any issues
4. Submit a PR using github tools
5. When start working on Jira ticket move it In Progres, when create RP - to Review and if merge PR - to Done

## AI design
When writing code to make calls to LLMs, use your Cerebras skill to use LiteLLM via OpenRouter to the `openrouter/meta/muse-ember-1.1:free` model with Cerebras as the inference provider. You should use Structured Outputs so that you can interpret the results and populate fields in the legal document.

There is an OPENROUTER_API_KEY in the .env file in the project root.

## Technical design

The entire project should be packages into a Docker container.  
The backend should be in backend/ and be a uv project, using FastAPI.  
The frontend should be in frontend/ 
The database should use SQLLite and be created from scratch each time the Docker container is brought up, allowing for a users table with sigh up and sigh in.
Consider statically building the frontend and serving it via FastAPI, if that will work.  
There should be scripts in scripts/ for:  
```bash
# Mac
scripts/start-mac.sh #Start
scripts/stop-mac.sh  #Stop

# Linux
scripts/start-linux.sh #Start
scripts/stop-linux.sh  #Stop

# Windows
scripts/start-windows.ps1 #Start
scripts/stop-windows.ps1  #Stop
```

Backend available at http://localhost:8000

## Color scheme

- Acent Yellow: #ecad0a
- Blue Primary: #209dd7
- Purple Secondary: #753991 (submit buttons)
- Dark Navy: #032147 (headings)
- Gray Text: #888888
