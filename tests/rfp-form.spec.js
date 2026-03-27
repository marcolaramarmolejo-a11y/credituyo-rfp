// @ts-check
const { test, expect } = require('@playwright/test');
const path = require('path');
const fs = require('fs');

const HTML_PATH = path.resolve(__dirname, '../index.html');
// Strip external resource links to avoid network blocks in CI/sandbox environments
const HTML_CONTENT = fs.readFileSync(HTML_PATH, 'utf-8')
  .replace(/<link[^>]*googleapis\.com[^>]*>/gi, '')
  .replace(/<link[^>]*rel=["']preconnect["'][^>]*>/gi, '');

/**
 * Load the RFP form HTML into the page using setContent to avoid network dependency.
 */
async function loadPage(page) {
  await page.setContent(HTML_CONTENT, { waitUntil: 'domcontentloaded' });
  // Wait for the JS initialisation to complete (category selection triggers DOM updates)
  await page.waitForSelector('#stepsBar .step', { timeout: 5000 });
}

test.describe('Page load and initial state', () => {
  test('page has correct title', async ({ page }) => {
    await loadPage(page);
    await expect(page).toHaveTitle('CREDITUYO — Formulario de Propuesta Tecnológica');
  });

  test('pre-selects Buró de Crédito category on load', async ({ page }) => {
    await loadPage(page);
    const catVal = await page.inputValue('#f_category');
    expect(catVal).toBe('buro');
  });

  test('shows Datos generales as active first step', async ({ page }) => {
    await loadPage(page);
    const activeStep = await page.locator('.step.active .step-name').first().textContent();
    expect(activeStep).toBe('Datos generales');
  });

  test('shows step 1 of total steps in progress text', async ({ page }) => {
    await loadPage(page);
    const progressText = await page.locator('#progressText').textContent();
    expect(progressText).toMatch(/Paso 1 de/);
  });

  test('back button is hidden on first step', async ({ page }) => {
    await loadPage(page);
    const backBtn = page.locator('#btnBack');
    await expect(backBtn).toHaveCSS('visibility', 'hidden');
  });

  test('next button shows Siguiente on first step', async ({ page }) => {
    await loadPage(page);
    const nextBtnText = await page.locator('#btnNext').textContent();
    expect(nextBtnText).toContain('Siguiente');
  });

  test('step 0 (info) form section is visible', async ({ page }) => {
    await loadPage(page);
    await expect(page.locator('#step-0')).toBeVisible();
  });

  test('category header shows Buró de Crédito after load', async ({ page }) => {
    await loadPage(page);
    const catName = await page.locator('#headerCatName').textContent();
    expect(catName).toBe('Buró de Crédito');
  });

  test('criteria steps are generated for buro category', async ({ page }) => {
    await loadPage(page);
    const sections = page.locator('#criteriaSteps .form-section');
    const count = await sections.count();
    expect(count).toBeGreaterThan(0);
  });
});

test.describe('Step 0 - Provider info form', () => {
  test.beforeEach(async ({ page }) => {
    await loadPage(page);
  });

  test('required fields are visible: company, email', async ({ page }) => {
    await expect(page.locator('#f_company')).toBeVisible();
    await expect(page.locator('#f_email')).toBeVisible();
  });

  test('optional fields are visible', async ({ page }) => {
    await expect(page.locator('#f_country')).toBeVisible();
    await expect(page.locator('#f_contact_name')).toBeVisible();
    await expect(page.locator('#f_contact_title')).toBeVisible();
    await expect(page.locator('#f_phone')).toBeVisible();
    await expect(page.locator('#f_web')).toBeVisible();
    await expect(page.locator('#f_years')).toBeVisible();
    await expect(page.locator('#f_references')).toBeVisible();
    await expect(page.locator('#f_price')).toBeVisible();
  });

  test('shows alert when advancing with all required fields missing', async ({ page }) => {
    let alertMessage = '';
    page.on('dialog', async dialog => {
      alertMessage = dialog.message();
      await dialog.dismiss();
    });
    await page.locator('#btnNext').click();
    expect(alertMessage).toContain('campos obligatorios');
  });

  test('shows alert when company is missing', async ({ page }) => {
    let alertFired = false;
    page.on('dialog', async dialog => {
      alertFired = true;
      await dialog.dismiss();
    });
    await page.fill('#f_email', 'test@example.com');
    await page.locator('#btnNext').click();
    expect(alertFired).toBe(true);
  });

  test('shows alert when email is missing', async ({ page }) => {
    let alertFired = false;
    page.on('dialog', async dialog => {
      alertFired = true;
      await dialog.dismiss();
    });
    await page.fill('#f_company', 'Test Corp');
    await page.locator('#btnNext').click();
    expect(alertFired).toBe(true);
  });

  test('advances to next step when required fields are filled', async ({ page }) => {
    await page.fill('#f_company', 'Test Corp');
    await page.fill('#f_email', 'test@example.com');
    await page.locator('#btnNext').click();
    const progressText = await page.locator('#progressText').textContent();
    expect(progressText).toMatch(/Paso 2 de/);
  });

  test('can fill all info fields', async ({ page }) => {
    await page.fill('#f_company', 'Acme Credit SA');
    await page.fill('#f_country', 'Ecuador');
    await page.fill('#f_contact_name', 'Juan Pérez');
    await page.fill('#f_contact_title', 'CEO');
    await page.fill('#f_email', 'juan@acme.com');
    await page.fill('#f_phone', '+593 99 123 4567');
    await page.fill('#f_web', 'https://acme.com');
    await page.fill('#f_years', '10');
    await page.fill('#f_references', 'Banco del Pacífico');
    await page.fill('#f_price', 'USD 3,500/mes');

    expect(await page.inputValue('#f_company')).toBe('Acme Credit SA');
    expect(await page.inputValue('#f_email')).toBe('juan@acme.com');
    expect(await page.inputValue('#f_years')).toBe('10');
  });
});

test.describe('Navigation and step indicator', () => {
  test.beforeEach(async ({ page }) => {
    await loadPage(page);
    await page.fill('#f_company', 'Test Corp');
    await page.fill('#f_email', 'test@example.com');
  });

  test('back button becomes visible after advancing', async ({ page }) => {
    await page.locator('#btnNext').click();
    const backBtn = page.locator('#btnBack');
    await expect(backBtn).toHaveCSS('visibility', 'visible');
  });

  test('back button returns to previous step', async ({ page }) => {
    await page.locator('#btnNext').click();
    expect(await page.locator('#progressText').textContent()).toMatch(/Paso 2/);

    await page.locator('#btnBack').click();
    expect(await page.locator('#progressText').textContent()).toMatch(/Paso 1/);
  });

  test('step indicator updates as user advances', async ({ page }) => {
    await page.locator('#btnNext').click();
    const activeStep = await page.locator('.step.active .step-name').first().textContent();
    expect(activeStep).not.toBe('Datos generales');
  });

  test('completed steps show checkmark', async ({ page }) => {
    await page.locator('#btnNext').click();
    const doneStep = page.locator('.step.done').first();
    await expect(doneStep).toBeVisible();
    const check = await doneStep.locator('.step-check').textContent();
    expect(check).toBe('✓');
  });

  test('can navigate forward through all criteria sections', async ({ page }) => {
    // buro has 3 sections, so: info(1) + sec1(2) + sec2(3) + sec3(4) + review(5)
    await page.locator('#btnNext').click(); // paso 2
    await page.locator('#btnNext').click(); // paso 3
    await page.locator('#btnNext').click(); // paso 4
    await page.locator('#btnNext').click(); // paso 5 (review)
    expect(await page.locator('#progressText').textContent()).toMatch(/Paso 5 de 5/);
  });

  test('clicking completed step navigates back to it', async ({ page }) => {
    await page.locator('#btnNext').click(); // go to step 2
    await page.locator('.step.done').first().click();
    expect(await page.locator('#progressText').textContent()).toMatch(/Paso 1/);
  });

  test('step indicator shows correct number of steps for buro', async ({ page }) => {
    // buro: 3 sections + info + review = 5 steps
    const steps = page.locator('#stepsBar .step');
    expect(await steps.count()).toBe(5);
  });
});

test.describe('Criteria section - mandatory requirements (buro)', () => {
  test.beforeEach(async ({ page }) => {
    await loadPage(page);
    await page.fill('#f_company', 'Test Corp');
    await page.fill('#f_email', 'test@example.com');
    await page.locator('#btnNext').click(); // Go to first criteria section
  });

  test('shows mandatory badge on required criteria', async ({ page }) => {
    const mandatoryBadge = page.locator('.mandatory-badge').first();
    await expect(mandatoryBadge).toBeVisible();
    expect(await mandatoryBadge.textContent()).toContain('Requisito obligatorio');
  });

  test('shows Yes/No buttons for mandatory criteria', async ({ page }) => {
    await expect(page.locator('.yn-btn.yes').first()).toBeVisible();
    await expect(page.locator('.yn-btn.no').first()).toBeVisible();
  });

  test('Yes button text says Sí, cumplimos', async ({ page }) => {
    const text = await page.locator('.yn-btn.yes').first().textContent();
    expect(text).toContain('Sí, cumplimos');
  });

  test('No button text says No aplicable', async ({ page }) => {
    const text = await page.locator('.yn-btn.no').first().textContent();
    expect(text).toContain('No aplicable');
  });

  test('clicking Yes button marks it as selected', async ({ page }) => {
    const yesBtn = page.locator('.yn-btn.yes').first();
    await yesBtn.click();
    await expect(yesBtn).toHaveClass(/selected/);
  });

  test('clicking No button marks it as selected', async ({ page }) => {
    const noBtn = page.locator('.yn-btn.no').first();
    await noBtn.click();
    await expect(noBtn).toHaveClass(/selected/);
  });

  test('selecting Yes deselects No', async ({ page }) => {
    const noBtn = page.locator('.yn-btn.no').first();
    const yesBtn = page.locator('.yn-btn.yes').first();
    await noBtn.click();
    await yesBtn.click();
    await expect(noBtn).not.toHaveClass(/selected/);
    await expect(yesBtn).toHaveClass(/selected/);
  });

  test('selecting No deselects Yes', async ({ page }) => {
    const yesBtn = page.locator('.yn-btn.yes').first();
    const noBtn = page.locator('.yn-btn.no').first();
    await yesBtn.click();
    await noBtn.click();
    await expect(yesBtn).not.toHaveClass(/selected/);
    await expect(noBtn).toHaveClass(/selected/);
  });

  test('mandatory criteria show evidence textarea', async ({ page }) => {
    await expect(page.locator('.rating-card textarea').first()).toBeVisible();
  });

  test('can type in evidence textarea', async ({ page }) => {
    const textarea = page.locator('.rating-card textarea').first();
    await textarea.fill('Sí, tenemos integración con la SB desde 2020.');
    expect(await textarea.inputValue()).toBe('Sí, tenemos integración con la SB desde 2020.');
  });

  test('shows criteria weight percentage', async ({ page }) => {
    const weight = page.locator('.rating-card-weight').first();
    await expect(weight).toBeVisible();
    expect(await weight.textContent()).toMatch(/Peso \d+%/);
  });

  test('shows criteria name and hint text', async ({ page }) => {
    await expect(page.locator('.rating-card-name').first()).toBeVisible();
    await expect(page.locator('.rating-card-hint').first()).toBeVisible();
  });
});

test.describe('Criteria section - optional scoring (buro)', () => {
  test.beforeEach(async ({ page }) => {
    await loadPage(page);
    await page.fill('#f_company', 'Test Corp');
    await page.fill('#f_email', 'test@example.com');
    await page.locator('#btnNext').click(); // Section 1: mandatory (Cobertura y calidad)
    await page.locator('#btnNext').click(); // Section 2: optional (Integración técnica)
  });

  test('shows score slider for optional criteria', async ({ page }) => {
    await expect(page.locator('.form-section.active input[type="range"]').first()).toBeVisible();
  });

  test('slider starts at 0', async ({ page }) => {
    expect(await page.locator('.form-section.active input[type="range"]').first().inputValue()).toBe('0');
  });

  test('slider has correct range min=0 max=5', async ({ page }) => {
    const slider = page.locator('.form-section.active input[type="range"]').first();
    expect(await slider.getAttribute('min')).toBe('0');
    expect(await slider.getAttribute('max')).toBe('5');
  });

  test('score label updates when slider changes', async ({ page }) => {
    const slider = page.locator('.form-section.active input[type="range"]').first();
    await slider.fill('3');
    await slider.dispatchEvent('input');
    expect(await page.locator('.form-section.active .score-label').first().textContent()).toBe('3');
  });

  test('shows range labels: Sin definir to Excelente', async ({ page }) => {
    const text = await page.locator('.form-section.active .range-labels').first().textContent();
    expect(text).toContain('Sin definir');
    expect(text).toContain('Excelente');
  });

  test('can set slider to max value 5', async ({ page }) => {
    const slider = page.locator('.form-section.active input[type="range"]').first();
    await slider.fill('5');
    await slider.dispatchEvent('input');
    expect(await slider.inputValue()).toBe('5');
    expect(await page.locator('.form-section.active .score-label').first().textContent()).toBe('5');
  });

  test('optional criteria have description textarea', async ({ page }) => {
    await expect(page.locator('.form-section.active .rating-card textarea').first()).toBeVisible();
  });
});

test.describe('Review step', () => {
  async function navigateToReview(page) {
    await loadPage(page);
    await page.fill('#f_company', 'Test Provider SA');
    await page.fill('#f_country', 'Ecuador');
    await page.fill('#f_email', 'proveedor@test.com');
    await page.fill('#f_contact_name', 'Ana García');
    await page.locator('#btnNext').click(); // step 1
    await page.locator('#btnNext').click(); // step 2
    await page.locator('#btnNext').click(); // step 3
    await page.locator('#btnNext').click(); // review
  }

  test('review step is visible on last step', async ({ page }) => {
    await navigateToReview(page);
    await expect(page.locator('#step-review')).toBeVisible();
  });

  test('review shows provider company name', async ({ page }) => {
    await navigateToReview(page);
    expect(await page.locator('#reviewContent').textContent()).toContain('Test Provider SA');
  });

  test('review shows provider email', async ({ page }) => {
    await navigateToReview(page);
    expect(await page.locator('#reviewContent').textContent()).toContain('proveedor@test.com');
  });

  test('review shows provider country', async ({ page }) => {
    await navigateToReview(page);
    expect(await page.locator('#reviewContent').textContent()).toContain('Ecuador');
  });

  test('review shows category name', async ({ page }) => {
    await navigateToReview(page);
    expect(await page.locator('#reviewContent').textContent()).toContain('Buró de Crédito');
  });

  test('review shows unanswered mandatory as Sin responder', async ({ page }) => {
    await navigateToReview(page);
    expect(await page.locator('#reviewContent').textContent()).toContain('Sin responder');
  });

  test('download button appears on review step', async ({ page }) => {
    await navigateToReview(page);
    expect(await page.locator('#btnNext').textContent()).toContain('Descargar propuesta');
  });

  test('review shows section headers from buro criteria', async ({ page }) => {
    await navigateToReview(page);
    expect(await page.locator('#reviewContent').textContent()).toContain('Cobertura y calidad del dato');
  });

  test('review shows all three buro section names', async ({ page }) => {
    await navigateToReview(page);
    const text = await page.locator('#reviewContent').textContent();
    expect(text).toContain('Cobertura y calidad del dato');
    expect(text).toContain('Integración técnica');
    expect(text).toContain('Precio y condiciones');
  });

  test('review card shows Datos del proveedor header', async ({ page }) => {
    await navigateToReview(page);
    expect(await page.locator('#reviewContent').textContent()).toContain('Datos del proveedor');
  });
});

test.describe('JSON download and success screen', () => {
  async function navigateToReview(page) {
    await loadPage(page);
    await page.fill('#f_company', 'Equifax Ecuador');
    await page.fill('#f_email', 'contacto@equifax.ec');
    await page.locator('#btnNext').click();
    await page.locator('#btnNext').click();
    await page.locator('#btnNext').click();
    await page.locator('#btnNext').click();
  }

  test('clicking download triggers file download', async ({ page }) => {
    await navigateToReview(page);
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('#btnNext').click(),
    ]);
    expect(download).toBeTruthy();
    expect(download.suggestedFilename()).toMatch(/CREDITUYO_Propuesta_/);
    expect(download.suggestedFilename()).toMatch(/\.json$/);
  });

  test('download filename includes company name', async ({ page }) => {
    await navigateToReview(page);
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('#btnNext').click(),
    ]);
    expect(download.suggestedFilename()).toContain('Equifax');
  });

  test('download filename includes category', async ({ page }) => {
    await navigateToReview(page);
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('#btnNext').click(),
    ]);
    expect(download.suggestedFilename()).toContain('buro');
  });

  test('success screen appears after download', async ({ page }) => {
    await navigateToReview(page);
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('#btnNext').click(),
    ]);
    await download.path();
    await expect(page.locator('#successScreen')).toHaveClass(/show/);
  });

  test('success screen hides form elements', async ({ page }) => {
    await navigateToReview(page);
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('#btnNext').click(),
    ]);
    await download.path();
    await expect(page.locator('#formMain')).toBeHidden();
  });

  test('success screen has Llenar otra propuesta button', async ({ page }) => {
    await navigateToReview(page);
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('#btnNext').click(),
    ]);
    await download.path();
    const btnText = await page.locator('#successScreen button').textContent();
    expect(btnText).toContain('Llenar otra propuesta');
  });

  test('Llenar otra propuesta button resets form visibility', async ({ page }) => {
    await navigateToReview(page);
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('#btnNext').click(),
    ]);
    await download.path();
    await page.locator('#successScreen button').click();
    await expect(page.locator('#formMain')).toBeVisible();
    await expect(page.locator('#successScreen')).not.toHaveClass(/show/);
  });

  test('downloaded JSON has correct structure', async ({ page }) => {
    await navigateToReview(page);
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('#btnNext').click(),
    ]);
    const filePath = await download.path();
    const content = JSON.parse(fs.readFileSync(filePath, 'utf-8'));

    expect(content).toHaveProperty('_meta');
    expect(content).toHaveProperty('provider_info');
    expect(content).toHaveProperty('category');
    expect(content).toHaveProperty('criteria_scores');
    expect(content._meta.form_version).toBe('1.0');
    expect(content.category).toBe('buro');
    expect(content.provider_info.company).toBe('Equifax Ecuador');
    expect(content.provider_info.email).toBe('contacto@equifax.ec');
  });
});

test.describe('Criteria answer state captured in review', () => {
  test('YN yes answer shows as Cumple in review', async ({ page }) => {
    await loadPage(page);
    await page.fill('#f_company', 'Test Corp');
    await page.fill('#f_email', 'test@example.com');
    await page.locator('#btnNext').click(); // criteria step 1 (mandatory)

    await page.locator('.yn-btn.yes').first().click();

    await page.locator('#btnNext').click();
    await page.locator('#btnNext').click();
    await page.locator('#btnNext').click();

    expect(await page.locator('#reviewContent').textContent()).toContain('Cumple');
  });

  test('YN no answer shows as No cumple in review', async ({ page }) => {
    await loadPage(page);
    await page.fill('#f_company', 'Test Corp');
    await page.fill('#f_email', 'test@example.com');
    await page.locator('#btnNext').click();

    await page.locator('.yn-btn.no').first().click();

    await page.locator('#btnNext').click();
    await page.locator('#btnNext').click();
    await page.locator('#btnNext').click();

    expect(await page.locator('#reviewContent').textContent()).toContain('No cumple');
  });

  test('score value is captured and shown in review', async ({ page }) => {
    await loadPage(page);
    await page.fill('#f_company', 'Test Corp');
    await page.fill('#f_email', 'test@example.com');
    await page.locator('#btnNext').click(); // mandatory section
    await page.locator('#btnNext').click(); // optional section (integration)

    const slider = page.locator('.form-section.active input[type="range"]').first();
    await slider.fill('4');
    await slider.dispatchEvent('input');

    await page.locator('#btnNext').click();
    await page.locator('#btnNext').click();

    expect(await page.locator('#reviewContent').textContent()).toContain('4/5');
  });

  test('note text is captured and shown in review', async ({ page }) => {
    await loadPage(page);
    await page.fill('#f_company', 'Test Corp');
    await page.fill('#f_email', 'test@example.com');
    await page.locator('#btnNext').click();

    const textarea = page.locator('.rating-card textarea').first();
    await textarea.fill('Tenemos cobertura del 95% del mercado ecuatoriano.');
    await textarea.dispatchEvent('change');

    await page.locator('#btnNext').click();
    await page.locator('#btnNext').click();
    await page.locator('#btnNext').click();

    expect(await page.locator('#reviewContent').textContent()).toContain('Tenemos cobertura');
  });
});

test.describe('Accessibility and UI elements', () => {
  test.beforeEach(async ({ page }) => {
    await loadPage(page);
  });

  test('page has lang attribute set to es', async ({ page }) => {
    const lang = await page.locator('html').getAttribute('lang');
    expect(lang).toBe('es');
  });

  test('required fields have asterisk marker', async ({ page }) => {
    const count = await page.locator('.req').count();
    expect(count).toBeGreaterThan(0);
  });

  test('header band is visible', async ({ page }) => {
    await expect(page.locator('.header-band')).toBeVisible();
  });

  test('CREDITUYO logo badge is visible', async ({ page }) => {
    await expect(page.locator('.logo-badge')).toBeVisible();
  });

  test('step indicator bar is visible', async ({ page }) => {
    await expect(page.locator('#stepsBar')).toBeVisible();
  });

  test('nav bar with Previous and Next buttons is visible', async ({ page }) => {
    await expect(page.locator('#navBar')).toBeVisible();
    await expect(page.locator('#btnNext')).toBeVisible();
  });
});
