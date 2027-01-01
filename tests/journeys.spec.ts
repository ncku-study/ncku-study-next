import { test, expect, type Page, type Route } from '@playwright/test';

async function screenshot(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready);
  await expect(page).toHaveScreenshot(name, { animations: 'disabled', caret: 'initial' });
}

async function nextStep(page: Page, snapshot: string) {
  const next = page.getByRole('button', { name: '下一步', exact: true });
  await expect(next).toBeEnabled();
  await next.scrollIntoViewIfNeeded();
  await next.focus();
  await screenshot(page, snapshot);
  await next.click();
}

async function filter(page: Page, label: string, option: string) {
  await page.getByRole('button', { name: label, exact: true }).click();
  await page.getByRole('option', { name: option, exact: true }).click();
}

async function dropdown(page: Page, label: string, option: string) {
  await page.getByRole('button', { name: label, exact: true }).click();
  await page.getByRole('option', { name: option, exact: true }).click();
}

async function mockSubmission(page: Page, endpoint: string) {
  await page.route(`**/api/v2/${endpoint}`, async (route: Route) => {
    if (route.request().method() !== 'POST') return route.continue();
    await route.fulfill({ status: 201, json: { id: 'e2e-submission' } });
  });
}

async function confirmSubmission(page: Page, endpoint: string) {
  const dialog = page.getByRole('dialog', { name: /請確認填寫的內容/ });
  await expect(dialog).toBeVisible();
  const request = page.waitForRequest((req) => req.method() === 'POST' && new URL(req.url()).pathname === `/api/v2/${endpoint}`);
  await dialog.getByRole('button', { name: '確認送出' }).click();
  const payload = (await request).postDataJSON();
  await expect(page.getByRole('heading', { name: '感謝你的填寫!', exact: true })).toBeVisible();
  return payload;
}

test('major filters, reader navigation and overlay', async ({ page }) => {
  await page.goto('/major');
  await expect(page.getByTestId('major-page')).toHaveAttribute('data-hydrated', 'true');
  const cards = page.getByTestId('major-card');
  await expect(cards.first()).toBeVisible();
  await expect(page.getByRole('button', { name: '學系', exact: true })).toBeDisabled();
  await screenshot(page, 'major-list.png');

  await filter(page, '類別', '轉系');
  await filter(page, '學院', '電資學院');
  const filteredResponse = page.waitForResponse((response) => {
    const url = new URL(response.url());
    return url.pathname === '/api/v2/comments'
      && url.searchParams.get('category') === '轉系'
      && url.searchParams.get('college') === '電資學院'
      && url.searchParams.get('department') === '資訊系';
  });
  await filter(page, '學系', '資訊系');
  const response = await filteredResponse;
  expect(response.ok()).toBeTruthy();
  const result = await response.json();
  const matches = Array.isArray(result) ? result : result.data;
  expect(matches.length).toBeGreaterThan(1);
  expect(matches.every((item: { category: string; department: string; in_maj: string }) =>
    item.category === '轉系' && item.department === '電資學院' && item.in_maj === '資訊系',
  )).toBeTruthy();
  await expect(cards.first()).toContainText('資訊系');
  await expect(cards.first()).toContainText('電資學院');
  await cards.first().getByRole('link', { name: '詳細內容' }).click();

  const overlay = page.getByTestId('major-modal-overlay');
  await expect(overlay).toBeVisible();
  const firstUrl = page.url();
  await screenshot(page, 'major-first.png');
  await overlay.getByRole('link', { name: 'next' }).click();
  await expect(page).not.toHaveURL(firstUrl);
  await expect(overlay.getByRole('link', { name: 'previous' })).toBeVisible();
  await screenshot(page, 'major-next.png');
  await overlay.click({ position: { x: 5, y: 5 } });
  await expect(overlay).toHaveCount(0);
  await expect(page).toHaveURL(/\/major$/);
});

test('study reader navigation and overlay', async ({ page }) => {
  await page.goto('/study');
  await expect(page.getByTestId('study-page')).toHaveAttribute('data-hydrated', 'true');
  const cards = page.getByTestId('study-card');
  await expect(cards.first()).toBeVisible();
  await screenshot(page, 'study-list.png');
  await cards.first().getByRole('link').click();

  const overlay = page.getByTestId('study-modal-overlay');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  const firstUrl = page.url();
  await screenshot(page, 'study-first.png');
  await dialog.getByRole('link', { name: 'next' }).click();
  await expect(page).not.toHaveURL(firstUrl);
  await expect(dialog.getByRole('link', { name: 'previous' })).toBeVisible();
  await screenshot(page, 'study-next.png');
  await overlay.click({ position: { x: 5, y: 5 } });
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(/\/study$/);
});

test('submit transfer feedback with the expected API payload', async ({ page }) => {
  await mockSubmission(page, 'comments');
  await page.goto('/post');
  await page.getByRole('button', { name: '轉輔雙主心得' }).click();
  await nextStep(page, 'post-major-type.png');
  await dropdown(page, '申請年度', '114');
  await dropdown(page, '申請類別', '轉系');
  await dropdown(page, '原主修科系', '中文系');
  await dropdown(page, '目標申請科系', '資訊系');
  await page.locator('input[name="rank_1"]').fill('3');
  await page.locator('input[name="rank_2"]').fill('40');
  await page.locator('input[name="score"]').fill('87.5');
  await dropdown(page, '申請結果', '通過');
  await page.locator('textarea[name="comment"]').fill('這是轉系心得測試文字，平時整理筆記並練習題目。');
  await nextStep(page, 'post-major-form.png');
  const payload = await confirmSubmission(page, 'comments');
  expect(payload).toEqual({
    postType: 'major', category: '轉系', rank_1: '3', rank_2: '40',
    year: 114, score: '87.5', isPass: 'true', out_maj: '中文系', in_maj: '資訊系',
    department: '資訊系', comment: '這是轉系心得測試文字，平時整理筆記並練習題目。',
    title: '', content: '', major: '中文系', studyCategories: [], statistics: {}, otherStat: [],
  });
});

test('submit general study feedback with the expected API payload', async ({ page }) => {
  await mockSubmission(page, 'studies');
  await page.goto('/post');
  await page.getByRole('button', { name: '一般學業心得' }).click();
  await nextStep(page, 'post-study-type.png');
  await page.locator('input[name="title"]').fill('一般學業心得測試');
  await dropdown(page, '原主修科系', '中文系');
  await dropdown(page, '年份', '114');
  await nextStep(page, 'post-study-basic.png');
  await page.getByRole('button', { name: '學年成績', exact: true }).click();
  await page.locator('input[name="statistics.學年成績"]').fill('87.5');
  await page.getByRole('button', { name: '+ 其他類別' }).click();
  await page.locator('input[name="otherStat.0.name"]').fill('練習次數');
  await page.locator('input[name="otherStat.0.value"]').fill('5');
  await page.locator('textarea[name="content"]').fill('這是一般學業心得測試文字，課後會整理練習內容。');
  await nextStep(page, 'post-study-details.png');
  const payload = await confirmSubmission(page, 'studies');
  expect(payload).toEqual({
    postType: 'study', category: '轉系', rank_1: '', rank_2: '', year: 114,
    score: '', isPass: 'true', out_maj: '中文系', in_maj: '中文系', department: '', comment: '',
    title: '一般學業心得測試', content: '這是一般學業心得測試文字，課後會整理練習內容。',
    major: '中文系', studyCategories: ['學年成績'], statistics: { 學年成績: '87.5' },
    otherStat: [{ name: '練習次數', value: '5' }],
  });
});
