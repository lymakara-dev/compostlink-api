import { ValueTransformer } from 'typeorm';

/** Postgres returns numeric columns as strings. Convert them to numbers. */
export const numericTransformer: ValueTransformer = {
  to: (value?: number | null) => value,
  from: (value?: string | null) =>
    value === null || value === undefined ? value : parseFloat(value),
};
