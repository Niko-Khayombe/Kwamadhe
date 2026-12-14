import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SearchBar from './SearchBar';

describe('SearchBar', () => {
  it('does not trigger a search or navigation just because the homepage mounted', async () => {
    const onSearch = vi.fn();
    render(<SearchBar onSearch={onSearch} debounceMs={20} />);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(onSearch).not.toHaveBeenCalled();
  });

  it('debounces onSearch — does not fire on every keystroke', async () => {
    const onSearch = vi.fn();
    const user = userEvent.setup();
    render(<SearchBar onSearch={onSearch} debounceMs={50} />);

    const input = screen.getByPlaceholderText('Search…');
    await user.type(input, 'pizza');

    // Mid-typing, the debounce hasn't fired for every keystroke yet.
    expect(onSearch.mock.calls.length).toBeLessThan(5);

    await waitFor(() => {
      expect(onSearch).toHaveBeenLastCalledWith('pizza');
    });
  });
});
