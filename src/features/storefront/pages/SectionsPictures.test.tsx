// Tests for the pictures of a pictures section, in the section's edit dialog: the counter and the cards in the staff's order, the upload zone
// (one file, several, a drop, the files refused here and by the server, the lock at 6 pictures), Edit picture (title and link, in the banners'
// form), Delete with its confirm, the drag to a new order (saved through the picture order route, a `stale` refusal reads the section again) and
// the permission. Run through the whole app against the dev mock API. A drop is made through the DndContext's own `onDragEnd`.
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockServer } from '@/mocks/node';
import { problem } from '@/mocks/problem';
import { setupMockApi } from '@/test/renderApp';
import {
  addHomeSectionImage,
  deleteHomeSectionImage,
  listHomeSections,
  saveHomeSectionImageOrder,
  updateHomeSectionImage,
} from '../api';
import { LEFT_OUT_WORDS, PICTURES_FULL_WORDS, PICTURES_SAVED_WORDS } from '../lib/homeSections';
import { pngFile } from '../test/bannerFiles';
import { dndProps, dropCard } from '../test/dnd';
import {
  FEATURED,
  PICTURES,
  SEED_TITLES as SEED,
  cardOf,
  listOf,
  openEdit,
  openSections,
  sectionRow,
  sectionTitles,
} from '../test/homeSections';
import { recordRequests } from '../test/requests';
import { dialogOf } from '../test/storefrontPage';

vi.mock('@dnd-kit/core', async (original) => (await import('../test/dnd')).spyOnDndContext(await original()));

setupMockApi();
vi.setConfig({ testTimeout: 30_000 });
afterEach(() => vi.restoreAllMocks());

// The two pictures of the seed section "Discount pictures" (id 5): "Black discount" with the link /services, "Spring sale" with a https link.
const [BLACK_PIC, SPRING_PIC] = [1, 2];
const STALE = 'The pictures changed meanwhile. Reload and try again.';
const TOO_SMALL = 'The picture is too small: use at least 400 pixels on each side.';

type User = ReturnType<typeof userEvent.setup>;
type Dialog = ReturnType<typeof dialogOf>;
type Requests = ReturnType<typeof recordRequests>;

const picker = (dialog: Dialog) => dialog.getByLabelText('Picture files');
const zone = (dialog: Dialog) => dialog.getByRole('group', { name: 'Upload pictures' });
const lines = (dialog: Dialog) => within(dialog.getByRole('region', { name: 'Upload progress' }));
const pictureList = (dialog: Dialog) => within(dialog.getByRole('list', { name: 'Section pictures' }));
const pictureCard = (dialog: Dialog, title: string) =>
  within(pictureList(dialog).getByRole('listitem', { name: title }));

/** The titles of the pictures in the dialog, in order. */
const pictureTitles = (dialog: Dialog) =>
  pictureList(dialog)
    .getAllByRole('listitem')
    .map((item) => item.getAttribute('aria-label'));

/** The place a picture card says it has, such as "Position 2". */
const placeOf = (dialog: Dialog, title: string) =>
  pictureCard(dialog, title).getByText('Position').parentElement?.textContent;

const sectionRequests = (requests: Requests, method: string, path: string) =>
  requests.sent().filter((sent) => sent.method === method && sent.url.pathname === path);
const uploads = (requests: Requests) =>
  sectionRequests(requests, 'POST', `/admin/home-sections/${PICTURES}/images`);

/** Opens the edit dialog of the seed pictures section. */
async function openPictures(user: User, permissions?: string[]) {
  await openSections(permissions);
  return openEdit(user, 'Discount pictures');
}

describe('the panel', () => {
  it('shows the counter, what is saved at once, the upload zone and the pictures in order', async () => {
    const user = userEvent.setup();
    const dialog = await openPictures(user);
    expect(dialog.getByText('2 of 6 pictures')).toBeInTheDocument();
    expect(dialog.getByText(PICTURES_SAVED_WORDS)).toBeInTheDocument();
    expect(within(zone(dialog)).getByText('Drop pictures here to add them')).toBeInTheDocument();
    expect(dialog.getByRole('button', { name: 'Upload pictures…' })).toBeEnabled();
    expect(pictureTitles(dialog)).toEqual(['Black discount', 'Spring sale']);
    expect(placeOf(dialog, 'Black discount')).toBe('Position 1');
    expect(placeOf(dialog, 'Spring sale')).toBe('Position 2');
  });

  it('draws each card with its thumbnail, title, link or no link, size and buttons', async () => {
    const user = userEvent.setup();
    const dialog = await openPictures(user);
    const black = pictureCard(dialog, 'Black discount');
    expect(black.getByRole('img', { name: 'Picture of Black discount' })).toHaveClass('object-cover');
    expect(black.getByRole('heading', { name: 'Black discount' })).toBeInTheDocument();
    expect(black.getByText('/services')).toBeInTheDocument();
    expect(black.getByText('1400 × 832 px')).toBeInTheDocument();
    for (const name of ['Edit Black discount', 'Delete Black discount', 'Drag Black discount']) {
      expect(black.getByRole('button', { name })).toBeEnabled();
    }
    expect(pictureCard(dialog, 'Spring sale').getByText('https://example.com/spring')).toBeInTheDocument();
  });

  it('shows the empty state of the zone, and no list, for a section with no picture', async () => {
    mockServer.use(
      listOf([sectionRow(1, { title: 'Empty row', kind: 'images', source: null, serviceLimit: null })]),
    );
    const user = userEvent.setup();
    await openSections();
    const dialog = await openEdit(user, 'Empty row');
    expect(dialog.getByText('0 of 6 pictures')).toBeInTheDocument();
    expect(dialog.getByText('No pictures yet')).toBeInTheDocument();
    expect(dialog.getByRole('button', { name: 'Upload pictures…' })).toBeEnabled();
    expect(dialog.queryByRole('list', { name: 'Section pictures' })).not.toBeInTheDocument();
  });

  it('puts the pictures only in a pictures section: a services section has none of this', async () => {
    const user = userEvent.setup();
    await openSections();
    const dialog = await openEdit(user, 'Best sellers');
    expect(dialog.queryByRole('group', { name: 'Upload pictures' })).not.toBeInTheDocument();
    expect(dialog.queryByLabelText('Picture files')).not.toBeInTheDocument();
  });

  it('shows a new pictures section its pictures panel once it has been saved', async () => {
    const user = userEvent.setup();
    await openSections();
    await user.click(screen.getByRole('button', { name: 'Add section' }));
    const add = dialogOf('Add section');
    await user.type(add.getByRole('textbox', { name: 'Title' }), 'Spring row');
    await user.click(add.getByRole('button', { name: 'Pictures' }));
    await user.click(add.getByRole('button', { name: 'Add section' }));
    expect(await screen.findByText('Section added')).toBeInTheDocument();
    const card = await cardOf('Spring row');
    expect(await card.findByText('No pictures')).toBeInTheDocument();
    expect(card.getByText(LEFT_OUT_WORDS)).toBeInTheDocument();
    const dialog = await openEdit(user, 'Spring row');
    expect(dialog.getByText('No pictures yet')).toBeInTheDocument();
    await user.upload(picker(dialog), pngFile('first-ever.png'));
    expect(await screen.findByText('Picture added')).toBeInTheDocument();
    await waitFor(() => expect(pictureTitles(dialog)).toEqual(['First ever']));
    expect(dialog.getByText('1 of 6 pictures')).toBeInTheDocument();
    // The card behind the dialog follows: the shop will show the section now.
    expect(await (await cardOf('Spring row')).findByText('1 picture')).toBeInTheDocument();
    expect((await cardOf('Spring row')).queryByText(LEFT_OUT_WORDS)).not.toBeInTheDocument();
  });
});

describe('one file', () => {
  it('becomes one picture, titled from the file name, with no link, and last', async () => {
    const user = userEvent.setup();
    const dialog = await openPictures(user);
    const requests = recordRequests();
    await user.upload(picker(dialog), pngFile('summer_sale-2026.png'));
    expect(await screen.findByText('Picture added')).toBeInTheDocument();
    const [post] = uploads(requests);
    expect(post.form?.get('title')).toBe('Summer sale 2026');
    expect(post.form?.get('file')).toBeInstanceOf(Blob);
    expect(post.form?.has('linkUrl')).toBe(false);
    expect(lines(dialog).getByText('summer_sale-2026.png')).toBeInTheDocument();
    expect(lines(dialog).getByText('Added as “Summer sale 2026”')).toBeInTheDocument();
    expect(lines(dialog).getByRole('status')).toHaveTextContent('1 added');
    await waitFor(() =>
      expect(pictureTitles(dialog)).toEqual(['Black discount', 'Spring sale', 'Summer sale 2026']),
    );
    expect(dialog.getByText('3 of 6 pictures')).toBeInTheDocument();
    expect(pictureCard(dialog, 'Summer sale 2026').getByText('No link')).toBeInTheDocument();
    expect(placeOf(dialog, 'Summer sale 2026')).toBe('Position 3');
    expect(await (await cardOf('Discount pictures')).findByText('3 pictures')).toBeInTheDocument();
  });

  it('opens the file picker from the button, and takes several JPEG, PNG or WebP files', async () => {
    const user = userEvent.setup();
    const dialog = await openPictures(user);
    const click = vi.spyOn(picker(dialog), 'click');
    await user.click(dialog.getByRole('button', { name: 'Upload pictures…' }));
    expect(click).toHaveBeenCalledOnce();
    expect(picker(dialog)).toHaveAttribute('multiple');
    expect(picker(dialog)).toHaveAttribute('accept', 'image/jpeg,image/png,image/webp');
  });

  it('forgets the lines when the list is cleared, and the pictures stay', async () => {
    const user = userEvent.setup();
    const dialog = await openPictures(user);
    await user.upload(picker(dialog), pngFile('one.png'));
    await screen.findByText('Picture added');
    await user.click(dialog.getByRole('button', { name: 'Clear list' }));
    expect(dialog.queryByRole('region', { name: 'Upload progress' })).not.toBeInTheDocument();
    await waitFor(() => expect(pictureTitles(dialog)).toContain('One'));
  });

  it('adds the picture to its own section only, and leaves the other sections as they are', async () => {
    const user = userEvent.setup();
    const dialog = await openPictures(user);
    await user.upload(picker(dialog), pngFile('mine.png'));
    await screen.findByText('Picture added');
    expect(await sectionTitles()).toEqual(SEED);
    const stored = (await listHomeSections({ sort: ['sort'], order: ['asc'] })).data;
    expect(stored.find((section) => section.id === PICTURES)?.images).toHaveLength(3);
    expect(
      stored.filter((section) => section.id !== PICTURES).flatMap((section) => section.images),
    ).toHaveLength(0);
  });
});

describe('several files', () => {
  it('sends them one after another, each with its own line, and sums the run up once', async () => {
    const user = userEvent.setup();
    const dialog = await openPictures(user);
    const requests = recordRequests();
    await user.upload(picker(dialog), [
      pngFile('first.png'),
      pngFile('second_pic.png'),
      pngFile('third-one.png'),
    ]);
    expect(await screen.findByText('3 pictures added')).toBeInTheDocument();
    expect(uploads(requests).map((post) => post.form?.get('title'))).toEqual([
      'First',
      'Second pic',
      'Third one',
    ]);
    expect(lines(dialog).getByRole('status')).toHaveTextContent('3 added');
    await waitFor(() =>
      expect(pictureTitles(dialog)).toEqual([
        'Black discount',
        'Spring sale',
        'First',
        'Second pic',
        'Third one',
      ]),
    );
    expect(dialog.getByText('5 of 6 pictures')).toBeInTheDocument();
  });

  it('takes the files dropped on the zone, and stops the browser from opening them', async () => {
    const user = userEvent.setup();
    const dialog = await openPictures(user);
    const requests = recordRequests();
    expect(fireEvent.dragOver(zone(dialog), { dataTransfer: { types: ['Files'], files: [] } })).toBe(false);
    fireEvent.drop(zone(dialog), {
      dataTransfer: { types: ['Files'], files: [pngFile('dropped.png'), pngFile('two.png')] },
    });
    expect(await screen.findByText('2 pictures added')).toBeInTheDocument();
    expect(uploads(requests).map((post) => post.form?.get('title'))).toEqual(['Dropped', 'Two']);
  });

  it('ignores a drag that carries no files', async () => {
    const user = userEvent.setup();
    const dialog = await openPictures(user);
    expect(fireEvent.dragOver(zone(dialog), { dataTransfer: { types: ['text/plain'], files: [] } })).toBe(
      true,
    );
  });
});

describe('the files that are refused', () => {
  it('stops a wrong type and a file over 2 MiB here, with a line each and no request', async () => {
    const user = userEvent.setup({ applyAccept: false });
    const dialog = await openPictures(user);
    const requests = recordRequests();
    await user.upload(picker(dialog), [
      pngFile('anim.gif', 1400, 832, 0, 'image/gif'),
      pngFile('huge.png', 1400, 832, 2 * 1024 * 1024),
    ]);
    expect(await lines(dialog).findByText('Choose a JPEG, PNG or WebP picture.')).toBeInTheDocument();
    expect(lines(dialog).getByText('The picture is over 2 MiB. Choose a smaller file.')).toBeInTheDocument();
    expect(lines(dialog).getByRole('status')).toHaveTextContent('0 added, 2 not added');
    expect(uploads(requests)).toHaveLength(0);
    expect(screen.queryByText('Picture added')).not.toBeInTheDocument();
  });

  it('shows the server’s words per file, and the good files still go in', async () => {
    let call = 0;
    mockServer.use(
      http.post(
        '*/admin/home-sections/:id/images',
        () => {
          call += 1;
          return problem(422, 'VALIDATION_FAILED', 'Check the form', 'Some fields need attention.', [
            { field: 'file', message: TOO_SMALL, code: 'too_small' },
          ]);
        },
        { once: true },
      ),
    );
    const user = userEvent.setup({ applyAccept: false });
    const dialog = await openPictures(user);
    await user.upload(picker(dialog), [
      pngFile('tiny.png', 300, 300),
      pngFile('good.png'),
      pngFile('bad.gif', 1, 1, 0, 'image/gif'),
    ]);
    expect(await lines(dialog).findByText(TOO_SMALL)).toBeInTheDocument();
    expect(await lines(dialog).findByText('Added as “Good”')).toBeInTheDocument();
    expect(lines(dialog).getByText('Choose a JPEG, PNG or WebP picture.')).toBeInTheDocument();
    expect(lines(dialog).getByRole('status')).toHaveTextContent('1 added, 2 not added');
    expect(call).toBe(1);
    await waitFor(() => expect(pictureTitles(dialog)).toEqual(['Black discount', 'Spring sale', 'Good']));
  });

  it('shows the server’s title message as it comes', async () => {
    mockServer.use(
      http.post('*/admin/home-sections/:id/images', () =>
        problem(422, 'VALIDATION_FAILED', 'Check the form', 'Some fields need attention.', [
          { field: 'title', message: 'The title can be at most 120 characters.' },
        ]),
      ),
    );
    const user = userEvent.setup();
    const dialog = await openPictures(user);
    await user.upload(picker(dialog), pngFile('long.png'));
    expect(await lines(dialog).findByText('The title can be at most 120 characters.')).toBeInTheDocument();
  });

  it('shows the words of a file the server finds too large (413)', async () => {
    mockServer.use(
      http.post('*/admin/home-sections/:id/images', () =>
        problem(413, 'PAYLOAD_TOO_LARGE', 'Picture too large', 'A picture can be at most 2 MiB.'),
      ),
    );
    const user = userEvent.setup();
    const dialog = await openPictures(user);
    await user.upload(picker(dialog), pngFile('wide.png'));
    expect(await lines(dialog).findByText('A picture can be at most 2 MiB.')).toBeInTheDocument();
  });

  it('says nothing about cropping: the pictures of a section are not held to the banners’ shape', async () => {
    const user = userEvent.setup();
    const dialog = await openPictures(user);
    await user.upload(picker(dialog), pngFile('square.png', 1000, 1000));
    expect(await lines(dialog).findByText('Added as “Square”')).toBeInTheDocument();
    expect(lines(dialog).queryByText('Will be cropped')).not.toBeInTheDocument();
  });
});

describe('a section with 6 pictures', () => {
  it('turns the zone off at 6 pictures and says why', async () => {
    const user = userEvent.setup();
    const dialog = await openPictures(user);
    await user.upload(
      picker(dialog),
      Array.from({ length: 4 }, (_, index) => pngFile(`extra-${index + 1}.png`)),
    );
    expect(await screen.findByText('4 pictures added')).toBeInTheDocument();
    await dialog.findByText('6 of 6 pictures');
    const button = dialog.getByRole('button', { name: 'Upload pictures…' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('title', PICTURES_FULL_WORDS);
    expect(within(zone(dialog)).getByText(PICTURES_FULL_WORDS)).toBeInTheDocument();
    expect(picker(dialog)).toBeDisabled();
    const requests = recordRequests();
    fireEvent.drop(zone(dialog), { dataTransfer: { types: ['Files'], files: [pngFile('late.png')] } });
    expect(uploads(requests)).toHaveLength(0);
    // The real mock refuses a seventh picture on the file, as the server does.
    await expect(
      addHomeSectionImage(PICTURES, { file: pngFile('seventh.png'), title: 'Seventh' }),
    ).rejects.toMatchObject({
      status: 422,
      fieldErrors: { file: [PICTURES_FULL_WORDS] },
    });
  });

  it('lets one more in when a picture is deleted', async () => {
    const user = userEvent.setup();
    const dialog = await openPictures(user);
    await user.upload(
      picker(dialog),
      Array.from({ length: 4 }, (_, index) => pngFile(`extra-${index + 1}.png`)),
    );
    await dialog.findByText('6 of 6 pictures');
    await user.click(pictureCard(dialog, 'Extra 4').getByRole('button', { name: 'Delete Extra 4' }));
    await user.click(dialogOf('Delete this picture?').getByRole('button', { name: 'Delete picture' }));
    await dialog.findByText('5 of 6 pictures');
    expect(dialog.getByRole('button', { name: 'Upload pictures…' })).toBeEnabled();
    expect(picker(dialog)).toBeEnabled();
  });

  it('shows the server’s refusal when another person filled the section first', async () => {
    const user = userEvent.setup();
    const dialog = await openPictures(user);
    mockServer.use(
      http.post('*/admin/home-sections/:id/images', () =>
        problem(422, 'VALIDATION_FAILED', 'Check the form', 'Some fields need attention.', [
          { field: 'file', message: PICTURES_FULL_WORDS, code: 'too_many' },
        ]),
      ),
    );
    await user.upload(picker(dialog), pngFile('late.png'));
    expect(await lines(dialog).findByText(PICTURES_FULL_WORDS)).toBeInTheDocument();
    expect(lines(dialog).getByRole('status')).toHaveTextContent('0 added, 1 not added');
  });
});

describe('a section that is not a pictures section', () => {
  it('is refused by the real mock server on the file for an upload, and 404 for the other picture routes', async () => {
    await openSections();
    await expect(addHomeSectionImage(FEATURED, { file: pngFile(), title: 'Nope' })).rejects.toMatchObject({
      status: 422,
      fieldErrors: { file: ['Pictures can only be added to a pictures section.'] },
    });
    await expect(updateHomeSectionImage(FEATURED, 1, { title: 'Nope' })).rejects.toMatchObject({
      status: 404,
    });
    await expect(deleteHomeSectionImage(FEATURED, 1)).rejects.toMatchObject({ status: 404 });
    await expect(saveHomeSectionImageOrder(FEATURED, { ids: [1] })).rejects.toMatchObject({ status: 404 });
    // A picture id the section does not hold is 404 too.
    await expect(updateHomeSectionImage(PICTURES, 99, { title: 'Nope' })).rejects.toMatchObject({
      status: 404,
    });
  });
});

describe('Edit picture', () => {
  /** Opens the dialog of one picture, on top of the section's dialog. */
  async function openPictureEdit(user: User, section: Dialog, title: string) {
    await user.click(pictureCard(section, title).getByRole('button', { name: `Edit ${title}` }));
    return dialogOf('Edit picture');
  }

  it('starts from the picture’s title and link, and sends only what changed, to the picture’s own route', async () => {
    const user = userEvent.setup();
    const section = await openPictures(user);
    const dialog = await openPictureEdit(user, section, 'Black discount');
    expect(dialog.getByRole('textbox', { name: 'Title' })).toHaveValue('Black discount');
    expect(dialog.getByRole('textbox', { name: 'Link' })).toHaveValue('/services');
    expect(dialog.getByText('/services or https://…')).toBeInTheDocument();
    const requests = recordRequests();
    await user.clear(dialog.getByRole('textbox', { name: 'Title' }));
    await user.type(dialog.getByRole('textbox', { name: 'Title' }), 'Black Friday sale');
    await user.click(dialog.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Picture saved')).toBeInTheDocument();
    const patches = requests.sent().filter((sent) => sent.method === 'PATCH');
    expect(patches).toHaveLength(1);
    expect(patches[0].url.pathname).toBe(`/admin/home-sections/${PICTURES}/images/${BLACK_PIC}`);
    expect(patches[0].body).toEqual({ title: 'Black Friday sale' });
    await waitFor(() => expect(pictureTitles(section)).toEqual(['Black Friday sale', 'Spring sale']));
    // Only the picture dialog closed: the section's dialog is still open, and the section itself was not saved.
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Edit picture' })).not.toBeInTheDocument(),
    );
    expect(screen.getByRole('dialog', { name: 'Edit section' })).toBeInTheDocument();
    expect(sectionRequests(requests, 'PATCH', `/admin/home-sections/${PICTURES}`)).toHaveLength(0);
    expect(await sectionTitles()).toEqual(SEED);
  });

  it('changes the link, and an emptied link is sent as null', async () => {
    const user = userEvent.setup();
    const section = await openPictures(user);
    let dialog = await openPictureEdit(user, section, 'Black discount');
    const requests = recordRequests();
    await user.clear(dialog.getByRole('textbox', { name: 'Link' }));
    await user.type(dialog.getByRole('textbox', { name: 'Link' }), 'https://example.com/black');
    await user.click(dialog.getByRole('button', { name: 'Save changes' }));
    await screen.findByText('Picture saved');
    const patches = () => requests.sent().filter((sent) => sent.method === 'PATCH');
    expect(patches().at(-1)?.body).toEqual({ linkUrl: 'https://example.com/black' });
    expect(
      await pictureCard(section, 'Black discount').findByText('https://example.com/black'),
    ).toBeInTheDocument();

    dialog = await openPictureEdit(user, section, 'Spring sale');
    await user.clear(dialog.getByRole('textbox', { name: 'Link' }));
    await user.click(dialog.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(patches().at(-1)?.body).toEqual({ linkUrl: null }));
    expect(patches().at(-1)?.url.pathname).toBe(`/admin/home-sections/${PICTURES}/images/${SPRING_PIC}`);
    expect(await pictureCard(section, 'Spring sale').findByText('No link')).toBeInTheDocument();
  });

  it('says nothing changed, and sends nothing, when nothing did', async () => {
    const user = userEvent.setup();
    const section = await openPictures(user);
    const dialog = await openPictureEdit(user, section, 'Spring sale');
    const requests = recordRequests();
    await user.click(dialog.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Nothing changed')).toBeInTheDocument();
    expect(requests.sent().some((sent) => sent.method === 'PATCH')).toBe(false);
  });

  it('asks for a title before it sends anything', async () => {
    const user = userEvent.setup();
    const section = await openPictures(user);
    const dialog = await openPictureEdit(user, section, 'Spring sale');
    const requests = recordRequests();
    await user.clear(dialog.getByRole('textbox', { name: 'Title' }));
    await user.click(dialog.getByRole('button', { name: 'Save changes' }));
    expect(await dialog.findByText('Enter a title.')).toBeInTheDocument();
    expect(requests.sent().some((sent) => sent.method === 'PATCH')).toBe(false);
  });

  it('is refused by the real mock server for a javascript: link, under the Link field', async () => {
    const user = userEvent.setup();
    const section = await openPictures(user);
    const dialog = await openPictureEdit(user, section, 'Black discount');
    await user.clear(dialog.getByRole('textbox', { name: 'Link' }));
    await user.type(dialog.getByRole('textbox', { name: 'Link' }), 'javascript:alert(1)');
    await user.click(dialog.getByRole('button', { name: 'Save changes' }));
    await waitFor(() =>
      expect(dialog.getByRole('textbox', { name: 'Link' })).toHaveAttribute('aria-invalid', 'true'),
    );
    expect(
      dialog.getAllByText('Use a site path such as /services, or an address that starts with https://.')
        .length,
    ).toBeGreaterThan(0);
    expect(screen.getByRole('dialog', { name: 'Edit picture' })).toBeInTheDocument();
  });

  it('shows the server’s refusal of the title and the link, each under its own field', async () => {
    mockServer.use(
      http.patch('*/admin/home-sections/:id/images/:imageId', () =>
        problem(422, 'VALIDATION_FAILED', 'Check the form', 'Some fields need attention.', [
          { field: 'linkUrl', message: 'Use a site path or an https address.', code: 'custom' },
          { field: 'title', message: 'That title is already used.' },
        ]),
      ),
    );
    const user = userEvent.setup();
    const section = await openPictures(user);
    const dialog = await openPictureEdit(user, section, 'Black discount');
    await user.type(dialog.getByRole('textbox', { name: 'Title' }), ' 2');
    await user.type(dialog.getByRole('textbox', { name: 'Link' }), 'x');
    await user.click(dialog.getByRole('button', { name: 'Save changes' }));
    expect(await dialog.findByText('Use a site path or an https address.')).toBeInTheDocument();
    expect(dialog.getByText('That title is already used.')).toBeInTheDocument();
    expect(dialog.getByRole('textbox', { name: 'Title' })).toHaveAttribute('aria-invalid', 'true');
  });
});

describe('Delete picture', () => {
  it('asks first, says what happens, and leaves the picture when cancelled', async () => {
    const user = userEvent.setup();
    const section = await openPictures(user);
    const requests = recordRequests();
    await user.click(pictureCard(section, 'Spring sale').getByRole('button', { name: 'Delete Spring sale' }));
    const dialog = dialogOf('Delete this picture?');
    expect(
      dialog.getByText(/“Spring sale” leaves the section and the shop's home page\./),
    ).toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: 'Cancel' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Delete this picture?' })).not.toBeInTheDocument(),
    );
    expect(requests.sent().some((sent) => sent.method === 'DELETE')).toBe(false);
    expect(pictureTitles(section)).toEqual(['Black discount', 'Spring sale']);
    expect(screen.getByRole('dialog', { name: 'Edit section' })).toBeInTheDocument();
  });

  it('deletes the picture, counts one fewer and renumbers the places', async () => {
    const user = userEvent.setup();
    const section = await openPictures(user);
    const requests = recordRequests();
    await user.click(
      pictureCard(section, 'Black discount').getByRole('button', { name: 'Delete Black discount' }),
    );
    await user.click(dialogOf('Delete this picture?').getByRole('button', { name: 'Delete picture' }));
    expect(await screen.findByText('Picture deleted')).toBeInTheDocument();
    const deletes = requests.sent().filter((sent) => sent.method === 'DELETE');
    expect(deletes.map((sent) => sent.url.pathname)).toEqual([
      `/admin/home-sections/${PICTURES}/images/${BLACK_PIC}`,
    ]);
    await waitFor(() => expect(pictureTitles(section)).toEqual(['Spring sale']));
    expect(section.getByText('1 of 6 pictures')).toBeInTheDocument();
    expect(placeOf(section, 'Spring sale')).toBe('Position 1');
    expect(await (await cardOf('Discount pictures')).findByText('1 picture')).toBeInTheDocument();
  });

  it('keeps the dialog open and shows the server’s words when it refuses', async () => {
    mockServer.use(
      http.delete('*/admin/home-sections/:id/images/:imageId', () =>
        problem(404, 'NOT_FOUND', 'Not found', 'No picture with id 2.'),
      ),
    );
    const user = userEvent.setup();
    const section = await openPictures(user);
    await user.click(pictureCard(section, 'Spring sale').getByRole('button', { name: 'Delete Spring sale' }));
    const dialog = dialogOf('Delete this picture?');
    await user.click(dialog.getByRole('button', { name: 'Delete picture' }));
    expect(await dialog.findByText('No picture with id 2.')).toBeInTheDocument();
    expect(pictureTitles(section)).toContain('Spring sale');
  });

  it('leaves a section with no picture for the shop to leave out', async () => {
    const user = userEvent.setup();
    const section = await openPictures(user);
    for (const title of ['Black discount', 'Spring sale']) {
      await user.click(pictureCard(section, title).getByRole('button', { name: `Delete ${title}` }));
      await user.click(dialogOf('Delete this picture?').getByRole('button', { name: 'Delete picture' }));
      await waitFor(() =>
        expect(screen.queryByRole('dialog', { name: 'Delete this picture?' })).not.toBeInTheDocument(),
      );
    }
    await section.findByText('0 of 6 pictures');
    expect(section.queryByRole('list', { name: 'Section pictures' })).not.toBeInTheDocument();
    expect(section.getByText('No pictures yet')).toBeInTheDocument();
    const card = await cardOf('Discount pictures');
    expect(await card.findByText('No pictures')).toBeInTheDocument();
    expect(card.getByText(LEFT_OUT_WORDS)).toBeInTheDocument();
  });
});

describe('the order of the pictures', () => {
  const orders = (requests: Requests) =>
    sectionRequests(requests, 'POST', `/admin/home-sections/${PICTURES}/images/order`);

  /** The titles of the pictures the server holds, in its order. */
  async function stored() {
    const sections = (await listHomeSections({ sort: ['sort'], order: ['asc'] })).data;
    return sections.find((section) => section.id === PICTURES)?.images.map((image) => image.title);
  }

  it('puts a grip on every card, and says it in English like the other lists', async () => {
    const user = userEvent.setup();
    const section = await openPictures(user);
    for (const title of ['Black discount', 'Spring sale']) {
      const grip = pictureCard(section, title).getByRole('button', { name: `Drag ${title}` });
      expect(grip).toBeEnabled();
      expect(grip).toHaveAttribute('title', 'Drag to a new place');
    }
    const props = dndProps('a picture');
    expect(props.accessibility?.screenReaderInstructions?.draggable).toContain('To pick up a picture,');
    const announce = props.accessibility?.announcements;
    expect(announce?.onDragStart?.({ active: { id: SPRING_PIC } } as never)).toBe(
      'Picked up Spring sale, position 2 of 2.',
    );
  });

  it('shows the new order at once and saves it in ONE call with the ids of every picture of the section', async () => {
    const user = userEvent.setup();
    const section = await openPictures(user);
    const requests = recordRequests();
    await dropCard(SPRING_PIC, BLACK_PIC, 'a picture');
    expect(pictureTitles(section)).toEqual(['Spring sale', 'Black discount']);
    expect(placeOf(section, 'Spring sale')).toBe('Position 1');
    await waitFor(() => expect(orders(requests)).toHaveLength(1));
    expect(orders(requests)[0].body).toEqual({ ids: [SPRING_PIC, BLACK_PIC] });
    await waitFor(async () => expect(await stored()).toEqual(['Spring sale', 'Black discount']));
    // The list of sections is read again after the save, and the order of the sections themselves is not touched.
    await waitFor(() =>
      expect(
        requests
          .sent()
          .filter((sent) => sent.method === 'GET' && sent.url.pathname === '/admin/home-sections').length,
      ).toBeGreaterThan(0),
    );
    expect(pictureTitles(section)).toEqual(['Spring sale', 'Black discount']);
    expect(await sectionTitles()).toEqual(SEED);
    expect(requests.sent().some((sent) => sent.url.pathname === '/admin/home-sections/order')).toBe(false);
  });

  it('sends nothing for a drop on the same picture or on nothing', async () => {
    const user = userEvent.setup();
    const section = await openPictures(user);
    const requests = recordRequests();
    await dropCard(SPRING_PIC, SPRING_PIC, 'a picture');
    await dropCard(SPRING_PIC, null, 'a picture');
    expect(orders(requests)).toHaveLength(0);
    expect(pictureTitles(section)).toEqual(['Black discount', 'Spring sale']);
  });

  it('gives the order back and shows the server’s words when the pictures changed meanwhile', async () => {
    mockServer.use(
      http.post('*/admin/home-sections/:id/images/order', () =>
        problem(422, 'VALIDATION_FAILED', 'Check the form', 'Some fields need attention.', [
          { field: 'ids', message: STALE, code: 'stale' },
        ]),
      ),
    );
    const user = userEvent.setup();
    const section = await openPictures(user);
    await dropCard(SPRING_PIC, BLACK_PIC, 'a picture');
    expect(await screen.findByText('The order was not saved')).toBeInTheDocument();
    expect(screen.getByText(STALE)).toBeInTheDocument();
    await waitFor(() => expect(pictureTitles(section)).toEqual(['Black discount', 'Spring sale']));
    expect(await stored()).toEqual(['Black discount', 'Spring sale']);
  });

  it('reads the section again after the refusal, so a picture added meanwhile shows up', async () => {
    const user = userEvent.setup();
    const section = await openPictures(user);
    // The real mock refuses an order that does not name every picture: this one was added after the dialog opened.
    await addHomeSectionImage(PICTURES, { file: pngFile('late.png'), title: 'Added meanwhile' });
    await dropCard(SPRING_PIC, BLACK_PIC, 'a picture');
    expect(await screen.findByText('The order was not saved')).toBeInTheDocument();
    expect(screen.getByText(STALE)).toBeInTheDocument();
    await waitFor(() =>
      expect(pictureTitles(section)).toEqual(['Black discount', 'Spring sale', 'Added meanwhile']),
    );
    expect(section.getByText('3 of 6 pictures')).toBeInTheDocument();
  });

  it('is refused by the real mock server for a list that is not the whole list', async () => {
    await openSections();
    await expect(saveHomeSectionImageOrder(PICTURES, { ids: [BLACK_PIC] })).rejects.toMatchObject({
      status: 422,
      fieldErrors: { ids: [STALE] },
    });
    await expect(saveHomeSectionImageOrder(PICTURES, { ids: [BLACK_PIC, BLACK_PIC] })).rejects.toMatchObject({
      status: 422,
    });
    await expect(saveHomeSectionImageOrder(PICTURES, { ids: [SPRING_PIC, BLACK_PIC] })).resolves.toEqual({
      updated: 2,
    });
  });
});

describe('what each permission opens', () => {
  it('lets storefront:update alone change the pictures: the picture routes are changes of a section', async () => {
    const user = userEvent.setup();
    const dialog = await openPictures(user, ['storefront:read', 'storefront:update']);
    expect(dialog.getByRole('button', { name: 'Upload pictures…' })).toBeEnabled();
    await user.upload(picker(dialog), pngFile('by-update.png'));
    expect(await screen.findByText('Picture added')).toBeInTheDocument();
    await waitFor(() => expect(pictureTitles(dialog)).toContain('By update'));
  });

  it('does not open the dialog, and so the panel, for a role that only reads', async () => {
    await openSections(['storefront:read']);
    const card = await cardOf('Discount pictures');
    expect(card.getByText('2 pictures')).toBeInTheDocument();
    const edit = card.getByRole('button', { name: 'Edit Discount pictures' });
    expect(edit).toBeDisabled();
    expect(edit).toHaveAttribute('title', 'You need the storefront:update permission');
    expect(screen.queryByRole('group', { name: 'Upload pictures' })).not.toBeInTheDocument();
  });

  it('does not open the dialog for a role that may only add sections', async () => {
    await openSections(['storefront:read', 'storefront:create']);
    expect(
      (await cardOf('Discount pictures')).getByRole('button', { name: 'Edit Discount pictures' }),
    ).toBeDisabled();
  });
});
