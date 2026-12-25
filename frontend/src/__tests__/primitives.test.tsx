import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ResQNovaLogo } from '../components/ResQNovaLogo';
import { SeverityBadge, StatusPill } from '../components/ui/Primitives';

describe('ResQ-Nova UI Primitives', () => {
  it('renders original ResQ-Nova SVG logo and wordmark', () => {
    render(<ResQNovaLogo showWordmark subtitle="Command Centre" />);
    expect(screen.getByLabelText('ResQ-Nova logo')).toBeInTheDocument();
    expect(screen.getByText('Command Centre')).toBeInTheDocument();
  });

  it('renders SeverityBadge accurately', () => {
    render(<SeverityBadge severity="Critical" />);
    expect(screen.getByText('Critical')).toBeInTheDocument();
  });

  it('renders StatusPill with formatted status label', () => {
    render(<StatusPill status="en_route_hospital" />);
    expect(screen.getByText('en route hospital')).toBeInTheDocument();
  });
});
