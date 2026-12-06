// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { z } from 'zod';

type Scalar = string | number | undefined;
type BooleanInput = string | boolean | undefined;

const blankToUndefined = (value: Scalar | boolean): Scalar | boolean =>
    typeof value === 'string' && value.trim() === '' ? undefined : value;

const positiveInteger = z.union([z.string(), z.number()])
    .pipe(z.coerce.number<string | number>().int().positive());

const nonNegativeInteger = z.union([z.string(), z.number()])
    .pipe(z.coerce.number<string | number>().int().min(0));

const booleanValue = z.union([
    z.boolean(),
    z.string().trim().pipe(z.stringbool({ truthy: ['true', '1', 'yes'], falsy: ['false', '0', 'no'] })),
]);

export const optionalString = z.preprocess(
    (value: string | undefined) => blankToUndefined(value),
    z.string().optional(),
);

export const requiredString = z.preprocess(
    (value: string | undefined) => value,
    z.string().refine((value) => value.trim().length > 0, 'Required value cannot be blank'),
);

export const optionalPositiveInteger = z.preprocess(
    (value: Scalar) => blankToUndefined(value),
    positiveInteger.optional(),
);

export const requiredPositiveInteger = z.preprocess(
    (value: Scalar) => blankToUndefined(value),
    positiveInteger,
);

export const optionalNonNegativeInteger = z.preprocess(
    (value: Scalar) => blankToUndefined(value),
    nonNegativeInteger.optional(),
);

export const optionalBoolean = z.preprocess(
    (value: BooleanInput) => blankToUndefined(value),
    booleanValue.optional(),
);

export const requiredBoolean = z.preprocess(
    (value: BooleanInput) => blankToUndefined(value),
    booleanValue,
);
