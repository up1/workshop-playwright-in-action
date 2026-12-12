# Playwright Workshop
* Web Testing
* API Testing

## Start application for workshop
```
$npm run start:app
```

Access to web :: http://localhost:3100/

Data for testing
| Username | Password | Role |
|----------|----------|------|
| alice    | password123    | user |
| bob      | password123    | user  |
| admin    | admin123    | admin  |

Let's start testing the application using Playwright


## Initial Playwright Setup
```
$npm init playwright@latest

$npx playwright install
$npx playwright test
$npx playwright test --headed
$npx playwright test --ui
$npx playwright codegen http://localhost:3100/
```

## Workshop
* Flaky/Brittle test + Locator strategies
* Auto-waiting Mechanics และ Dynamic DOMs
* POM, Fixtures, Data-driven (CSV/JSON)
* Authentication and Multi-Context
* Network Interception and Mocking
* Visual Regression and Component Testing
* วิเคราะห์ปัญหาด้วย Trace Viewer
* Multi-browser, multi-environment, parallel, sharding 