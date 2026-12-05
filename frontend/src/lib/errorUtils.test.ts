import { AxiosError } from 'axios';
import { describe, expect, it } from 'vitest';
import { extractErrorMessage } from './errorUtils';

describe('extractErrorMessage', () => {
  it('explains an API connection failure and keeps the configured endpoint visible', () => {
    const error = new AxiosError('Network Error', 'ERR_NETWORK', {
      baseURL: 'http://localhost:8080/api/v1',
    });

    expect(extractErrorMessage(error, 'Request failed')).toContain('http://localhost:8080/api/v1');
    expect(extractErrorMessage(error, 'Request failed')).toContain('Start the backend');
  });
});
