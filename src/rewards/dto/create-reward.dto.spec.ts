import { validate } from 'class-validator';
import { CreateRewardDto } from './create-reward.dto';

const build = (over: object = {}) =>
  Object.assign(new CreateRewardDto(), {
    title: 'Tote',
    description: 'Bag',
    imageUrl: 'https://example.com/a.png',
    pointRequired: 10,
    stockQuantity: 0,
    ...over,
  });

describe('CreateRewardDto', () => {
  it('accepts valid input', async () => {
    expect(await validate(build())).toEqual([]);
  });

  it.each([
    [{ title: '' }],
    [{ title: 'x'.repeat(101) }],
    [{ description: 'x'.repeat(501) }],
    [{ imageUrl: 'not a url' }],
    [{ imageUrl: 'javascript:alert(1)' }],
    [{ pointRequired: 0 }],
    [{ pointRequired: 1_000_001 }],
    [{ pointRequired: 1.5 }],
    [{ stockQuantity: -1 }],
    [{ stockQuantity: 1_000_001 }],
    [{ status: 'Bogus' }],
  ])('rejects %j', async (over) => {
    expect((await validate(build(over))).length).toBeGreaterThan(0);
  });
});
