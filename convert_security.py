#!/usr/bin/env python3
"""Convert security Mock pages to use API + FALLBACK pattern."""
import re
import sys
from pathlib import Path

def convert_admin_security(file_path: str):
    """Convert a security TSX file to use API with FALLBACK pattern."""
    p = Path(file_path)
    src = p.read_text(encoding='utf-8')

    # Determine the API namespace based on the filename
    name = p.stem  # Access, Audit, Encryption, etc.
    api_map = {
        'Access': ('security.access', 'list', 'policies'),
        'Audit': ('security.audit', 'logs', 'summary'),
        'Encryption': ('security.encryption', 'keys', 'status'),
        'Firewall': ('security.firewall', 'rules', 'stats'),
        'Incident': ('security.incident', 'list', 'detail'),
        'Intrusion': ('security.intrusion', 'alerts', 'stats'),
        'Policy': ('security.policy', 'list', 'detail'),
        'ThreatIntel': ('security.threatIntel', 'feeds', 'indicators'),
        'Vulnerability': ('security.vulnerability', 'list', 'detail'),
    }
    api_path, list_method, stats_method = api_map.get(name, ('security.dashboard', 'kpi', 'attacks'))

    # 1. Replace import line
    new_imports = (
        "import { useState, useEffect, useCallback } from 'react';\n"
        f"import {{ /* icons */ }} from 'lucide-react';\n"
    )

    # Extract existing lucide-react import for icons
    m = re.search(r"import \{([^}]+)\} from 'lucide-react';", src)
    existing_icons = m.group(1) if m else ''
    # Add Loader2, RefreshCw, AlertTriangle if not present
    icon_list = [i.strip() for i in existing_icons.split(',') if i.strip()]
    for ic in ['Loader2', 'RefreshCw', 'AlertTriangle']:
        if ic not in icon_list:
            icon_list.append(ic)
    icon_str = ', '.join(icon_list)

    # Build new imports
    new_src = re.sub(
        r"import \{[^}]+\} from 'lucide-react';",
        f"import {{ {icon_str} }} from 'lucide-react';",
        src,
        count=1,
    )
    # Replace useState import
    new_src = re.sub(
        r"import \{ useState \}( from 'react';)?",
        "import { useState, useEffect, useCallback } from 'react';",
        new_src,
        count=1,
    )
    # Add api import
    if "from '@/lib/api';" not in new_src:
        new_src = new_src.replace(
            "import { PageHeader, StatCard, SectionCard } from '@/components/PageComponents';",
            "import { PageHeader, StatCard, SectionCard } from '@/components/PageComponents';\nimport { api } from '@/lib/api';",
            1,
        )
    else:
        # Add only if missing
        if "import { api } from '@/lib/api';" not in new_src:
            new_src = new_src.replace(
                "import { PageHeader, StatCard, SectionCard } from '@/components/PageComponents';",
                "import { PageHeader, StatCard, SectionCard } from '@/components/PageComponents';\nimport { api } from '@/lib/api';",
                1,
            )

    # 2. Rename MOCK constants to FALLBACK_
    # Find all const declarations that look like mock data
    def replace_const(m):
        full = m.group(0)
        const_name = m.group(1)
        # Skip if already FALLBACK
        if const_name.startswith('FALLBACK_'):
            return full
        # Skip if it's a type (PascalCase that's a single word starting with capital - probably already type)
        # We rename by adding FALLBACK_ prefix
        return full.replace(f'const {const_name} =', f'const FALLBACK_{const_name} =', 1)

    # Match "const SOME_NAME = ..." where the next char is [ or { (an array/object literal)
    new_src = re.sub(
        r"const ([A-Z_][A-Z0-9_]*) = (\{|\[)",
        replace_const,
        new_src,
    )

    # 3. Find all FALLBACK_ names and build state declarations
    fallback_names = re.findall(r"const (FALLBACK_[A-Z_][A-Z0-9_]*)", new_src)

    # Generate state declarations for the first few
    # We'll insert state and loadData before the export default function
    return new_src, fallback_names


if __name__ == '__main__':
    if len(sys.argv) < 2:
        print("Usage: convert.py <file>")
        sys.exit(1)
    result, names = convert_admin_security(sys.argv[1])
    print(f"Found FALLBACK constants: {names}")
    print(result[:2000])
