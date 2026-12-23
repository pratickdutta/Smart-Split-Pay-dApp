import { afterEach, describe, it, expect } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import '@testing-library/jest-dom';
import BalanceCard from './BalanceCard';

afterEach(cleanup);

describe('BalanceCard', () => {
  it('formats the balance', () => {
    render(<BalanceCard balance={{ state: 'ok', value: '10000.5000000' }} />);
    expect(screen.getByText('10,000.50')).toBeInTheDocument();
  });
  it('never shows 0 when loading failed', () => {
    render(<BalanceCard balance={{ state: 'error' }} />);
    expect(screen.getByText(/Could not load your balance/)).toBeInTheDocument();
    expect(screen.queryByText('0')).not.toBeInTheDocument();
  });
  it('tells an unfunded account what to do', () => {
    render(<BalanceCard balance={{ state: 'unfunded' }} />);
    expect(screen.getByText(/not funded yet/)).toBeInTheDocument();
  });
});
