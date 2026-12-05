import {expect, test} from '@playwright/test';

async function signUp(page, username) {
  await page.getByLabel('Full name').fill('Sample ' + username);
  await page.getByLabel('Email address').fill(username + '-' + Date.now() + '@example.test');
  await page.getByLabel('Password', {exact: true}).fill('browser-test-password');
  await page.getByRole('button', {name: 'Create account', exact: true}).click();
}

test('resume analysis, edits, recheck and downloads', async ({page}) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.location().url + ' ' + message.text());
  });
  await page.goto('/');
  await expect(page.getByRole('heading', {level: 1})).toContainText('ATS score');
  await page.getByRole('button', {name: 'Keywords', exact: true}).click();
  await expect(page.getByText('Missing · Tableau')).toBeVisible();
  await page.getByRole('button', {name: 'Run this example'}).click();
  await expect(page.getByRole('heading', {name: 'ATS report', exact: true})).toBeVisible();
  await expect(page.getByRole('heading', {name: 'Missing keywords'})).toBeVisible();
  const report = page.waitForEvent('download');
  await page.getByRole('button', {name: 'Report PDF'}).click();
  expect((await report).suggestedFilename()).toBe('talentfreelancer-ats-report.pdf');
  await page.getByRole('button', {name: 'Improve My Resume — Free'}).click();
  await expect(page.getByRole('heading', {name: 'Sign in to edit your resume'})).toBeVisible();
  await signUp(page, 'analysis');
  await expect(page.getByRole('heading', {name: 'Review suggestions'})).toBeVisible();
  await page.getByRole('button', {name: 'Reject', exact: true}).last().click();
  await page.getByRole('button', {name: 'Accept all safe suggestions'}).click();
  const editor = page.getByLabel('Improved resume');
  await expect(editor).toHaveValue(/to track service/);
  await expect(editor).not.toHaveValue(/in order to/);
  await page.getByRole('button', {name: 'Undo', exact: true}).click();
  await expect(editor).toHaveValue(/in order to/);
  await page.getByRole('button', {name: 'Redo', exact: true}).click();
  await expect(editor).not.toHaveValue(/in order to/);
  await page.getByRole('button', {name: 'Recheck ATS score'}).click();
  await expect(page.getByRole('heading', {name: /\d+ → \d+ \/ 100/})).toBeVisible();
  await page.getByRole('button', {name: 'Open section builder'}).click();
  await page.getByLabel('Resume template').selectOption('executive');
  await page.getByRole('button', {name: 'Add section'}).click();
  await expect(page.getByLabel('Certifications', {exact: true})).toBeVisible();
  await page.getByLabel('Certifications', {exact: true}).fill('Example certification');
  for (const kind of ['PDF', 'DOCX', 'TXT']) {
    const download = page.waitForEvent('download');
    await page.getByRole('button', {name: kind, exact: true}).click();
    expect((await download).suggestedFilename()).toBe('resume.' + kind.toLowerCase());
  }
  expect(errors).toEqual([]);
});

test('template gallery filters, previews and opens the selected design', async ({page}) => {
  await page.setViewportSize({width: 390, height: 844});
  await page.goto('/resume-templates/');
  await expect(page.getByRole('status')).toHaveText('22 templates');
  await page.getByRole('button', {name: 'ATS Resume', exact: true}).click();
  await expect(page.getByRole('status')).toHaveText('10 templates');
  await page.getByRole('group', {name: 'Harbor Blue colors'}).getByRole('button', {name: 'Forest'}).click();
  await expect(page.getByRole('button', {name: 'Preview Harbor Blue · Forest'})).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.getByRole('searchbox', {name: 'Search templates'}).fill('Harbor Blue');
  await expect(page.getByRole('status')).toHaveText('1 template');
  await page.getByRole('button', {name: 'Preview Harbor Blue · Forest'}).click();
  const dialog = page.getByRole('dialog', {name: 'Harbor Blue · Forest'});
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await page.getByRole('button', {name: 'Preview Harbor Blue · Forest'}).click();
  const previewText = await dialog.locator('.resume-paper').innerText();
  await dialog.getByRole('link', {name: 'Use template'}).click();
  await expect(page).toHaveURL(/account/);
  await expect(page.getByRole('button', {name: 'Create account', exact: true})).toBeVisible();
  await expect(page.getByText('Continue with Google', {exact: true})).toHaveCount(0);
  await signUp(page, 'template');
  await expect(page.getByLabel('Resume template')).toHaveValue('harbor-blue-forest');
  await expect(page.getByLabel('Personal Information')).toHaveValue(/Devon Clarke/);
  const builderPreview = page.locator('.builder-paper .resume-paper');
  await expect(builderPreview).toHaveText(previewText, {useInnerText: true});
  await expect(page.getByRole('group', {name: 'Template colors'}).getByRole('button', {name: 'Forest'})).toHaveAttribute('aria-pressed', 'true');
  await page.getByLabel('Personal Information').fill('Morgan Example\nmorgan@example.test');
  await expect(builderPreview.getByRole('heading', {name: 'Morgan Example'})).toBeVisible();
  await expect(builderPreview.getByText('Director, Customer Operations', {exact: false})).toBeVisible();
  await page.getByRole('button', {name: 'Check ATS score', exact: true}).click();
  const result = page.getByRole('region', {name: 'Template ATS results'});
  await expect(result).toContainText('Harbor Blue · Forest');
  await expect(result).toContainText('1 PDF page');
  const pdf = page.waitForEvent('download');
  await page.getByRole('button', {name: 'PDF', exact: true}).click();
  expect((await pdf).suggestedFilename()).toBe('resume.pdf');
  await page.getByRole('button', {name: 'Start blank'}).click();
  await expect(page.getByLabel('Personal Information')).toHaveValue('');
  await expect(builderPreview).toContainText('Your resume preview will appear here');
  await expect(page.getByLabel('Resume template')).toHaveValue('harbor-blue-forest');
});

test('mobile navigation, keyboard focus, upload and pasted input', async ({page}) => {
  await page.setViewportSize({width: 390, height: 844});
  await page.goto('/');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', {name: /TalentFreelancer ATS/}).first()).toBeFocused();
  await page.getByRole('button', {name: 'Menu'}).click();
  await page.getByRole('navigation', {name: 'Main navigation'}).getByRole('link', {name: 'ATS Checker'}).click();
  await expect(page).toHaveURL(/ats-checker/);
  await page.getByRole('button', {name: 'Analyze My Resume'}).click();
  await expect(page.getByRole('alert').filter({hasText: 'Choose a resume'})).toBeVisible();
  await page.locator('input[type=file]').setInputFiles({
    name: 'example.txt', mimeType: 'text/plain',
    buffer: Buffer.from('Taylor Example\nemail@example.test\nExperience\nBuilt reports for 8 teams.'),
  });
  await expect(page.getByText('example.txt')).toBeVisible();
  await page.getByRole('button', {name: 'Analyze My Resume'}).click();
  await expect(page.getByRole('heading', {name: 'ATS report', exact: true})).toBeVisible();
  await page.getByRole('button', {name: 'Paste text'}).click();
  await page.getByLabel('Resume text').fill('Taylor Example\nemail@example.test\nSkills\nSQL and Excel');
  await page.getByRole('button', {name: 'Analyze My Resume'}).click();
  await expect(page.getByText('General resume analysis')).toBeVisible();
});
