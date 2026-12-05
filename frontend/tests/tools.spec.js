import {expect, test} from '@playwright/test';

test('career tools compare, draft, practice and save applications', async ({page}) => {
  await page.setViewportSize({width: 390, height: 844});
  await page.goto('/tools/');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await expect(page.getByRole('heading', {name: 'Career Tools'})).toBeVisible();
  const keyword = page.locator('#keywords');
  await keyword.getByLabel('Resume text').fill('Taylor Example\nSkills\nPython and Excel');
  await keyword.getByLabel('Job description').fill('Looking for Python, Excel and Tableau skills.');
  await keyword.getByRole('button', {name: 'Compare keywords'}).click();
  await expect(keyword.getByRole('heading', {name: /Keyword match/})).toBeVisible();
  await expect(keyword.getByText('tableau', {exact: true})).toBeVisible();

  const cover = page.locator('#cover-letter');
  await cover.getByLabel('Your name').fill('Taylor Example');
  await cover.getByLabel('Target role').fill('Operations Analyst');
  await cover.getByLabel('Company').fill('Example Works');
  await cover.getByLabel('Relevant accomplishment').fill('I automated reporting for eight support teams.');
  await cover.getByRole('button', {name: 'Draft cover letter'}).click();
  await expect(cover.getByLabel('Edit your cover letter')).toHaveValue(/eight support teams/);
  const letter = page.waitForEvent('download');
  await cover.getByRole('button', {name: 'Download TXT'}).click();
  expect((await letter).suggestedFilename()).toBe('cover-letter.txt');

  const interview = page.locator('#interview');
  await interview.getByLabel('Situation', {exact: true}).fill('Two support teams used separate reports.');
  await interview.getByRole('button', {name: 'Next question'}).click();
  await expect(interview.getByText('Question 2 of 4')).toBeVisible();
  await interview.getByRole('button', {name: 'Previous question'}).click();
  await expect(interview.getByLabel('Situation', {exact: true})).toHaveValue(/separate reports/);

  const tracker = page.locator('#applications');
  await tracker.getByLabel('Role', {exact: true}).fill('Operations Analyst');
  await tracker.getByLabel('Company', {exact: true}).fill('Example Works');
  await tracker.getByRole('button', {name: 'Add application'}).click();
  await tracker.getByLabel('Stage for Operations Analyst').selectOption('Interview');
  await page.reload();
  await expect(tracker.getByLabel('Stage for Operations Analyst')).toHaveValue('Interview');
  const applications = page.waitForEvent('download');
  await tracker.getByRole('button', {name: 'Export applications'}).click();
  expect((await applications).suggestedFilename()).toBe('job-applications.json');
  await tracker.getByRole('button', {name: 'Remove Operations Analyst'}).click();
  await expect(tracker.getByText('No applications in this view.')).toBeVisible();
});
