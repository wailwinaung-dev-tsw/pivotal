// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
    optionalBoolean,
    optionalNonNegativeInteger,
    optionalPositiveInteger,
    requiredBoolean,
    requiredPositiveInteger,
} from '@shared/foundation/config-schema';

describe('configuration scalar schemas', () => {
    it('converts numbers while preserving blank and invalid input behavior', () => {
        for (const value of [undefined, '', '  ']) {
            assert.equal(optionalPositiveInteger.parse(value), undefined);
            assert.equal(requiredPositiveInteger.safeParse(value).success, false);
        }
        for (const value of ['5000', 5000]) {
            assert.equal(optionalPositiveInteger.parse(value), 5000);
            assert.equal(requiredPositiveInteger.parse(value), 5000);
        }
        for (const value of ['invalid', '-1', '1.5', '0', null, true]) {
            assert.equal(optionalPositiveInteger.safeParse(value).success, false);
        }
        assert.equal(optionalNonNegativeInteger.parse('0'), 0);
        assert.equal(optionalNonNegativeInteger.parse(' '), undefined);
    });

    it('converts only supported boolean values', () => {
        for (const value of [true, 'true', ' YES ', '1']) {
            assert.equal(requiredBoolean.parse(value), true);
        }
        for (const value of [false, 'false', ' NO ', '0']) {
            assert.equal(requiredBoolean.parse(value), false);
        }
        for (const value of [undefined, '', '  ']) {
            assert.equal(optionalBoolean.parse(value), undefined);
            assert.equal(requiredBoolean.safeParse(value).success, false);
        }
        for (const value of ['ture', 'on', 1, null]) {
            assert.equal(optionalBoolean.safeParse(value).success, false);
        }
    });
});
