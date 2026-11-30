import { NextResponse } from 'next/server';
import { getSessionPayload } from '@/lib/auth';
import { queryAll, syncRecurringExpensesForFamily } from '@/lib/db';
import type { ExpenseWithUser } from '@/lib/types';

export const dynamic = 'force-dynamic';

function csvEscape(val: string | number | null | undefined): string {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function xmlEscape(val: string | number | null | undefined): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function GET(request: Request) {
  try {
    const session = await getSessionPayload();
    if (!session || !session.family) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    const familyId = session.family.family_id;
    await syncRecurringExpensesForFamily(familyId);

    const { searchParams } = new URL(request.url);
    const scope = searchParams.get('scope') || 'monthly'; // monthly | yearly | custom
    const month = searchParams.get('month') || new Date().toISOString().slice(0, 7);
    const year = searchParams.get('year') || String(new Date().getFullYear());
    const startDate = searchParams.get('startDate') || '';
    const endDate = searchParams.get('endDate') || '';
    const memberId = searchParams.get('memberId') || '';
    const category = searchParams.get('category') || '';
    const format = searchParams.get('format') === 'xls' ? 'xls' : 'csv';

    const rows = await queryAll<ExpenseWithUser>(
      `SELECT
        e.*,
        COALESCE(u.name, 'Former Member') AS paid_by_name,
        COALESCE(u.avatar_color, '#64748b') AS paid_by_color,
        COALESCE(cu.name, 'Former Member') AS created_by_name
       FROM expenses e
       LEFT JOIN users u ON e.user_id = u.user_id
       LEFT JOIN users cu ON e.created_by = cu.user_id
       WHERE e.family_id = ?
       ORDER BY e.expense_date DESC, e.created_at DESC`,
      [familyId]
    );

    const filtered = rows.filter((e) => {
      if (scope === 'monthly' && !e.expense_date.startsWith(month)) return false;
      if (scope === 'yearly' && !e.expense_date.startsWith(`${year}-`)) return false;
      if (scope === 'custom') {
        if (startDate && e.expense_date < startDate) return false;
        if (endDate && e.expense_date > endDate) return false;
      }
      if (memberId && e.user_id !== memberId) return false;
      if (category && e.category !== category) return false;
      return true;
    });

    const total =
      Math.round(
        (filtered.reduce((sum, r) => sum + Number(r.amount || 0), 0) +
          Number.EPSILON) *
          100
      ) / 100;

    const safeFamilySlug = session.family.family_name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const periodLabel =
      scope === 'monthly'
        ? month
        : scope === 'yearly'
        ? year
        : `${startDate || 'all'}_to_${endDate || 'now'}`;

    if (format === 'xls') {
      const xmlRows = filtered
        .map(
          (r) => `
        <Row>
          <Cell><Data ss:Type="String">${xmlEscape(r.expense_date)}</Data></Cell>
          <Cell><Data ss:Type="String">${xmlEscape(r.item_name)}</Data></Cell>
          <Cell><Data ss:Type="String">${xmlEscape(r.category)}</Data></Cell>
          <Cell><Data ss:Type="Number">${Number(r.amount).toFixed(2)}</Data></Cell>
          <Cell><Data ss:Type="String">${xmlEscape(session.family!.currency)}</Data></Cell>
          <Cell><Data ss:Type="String">${xmlEscape(r.paid_by_name)}</Data></Cell>
          <Cell><Data ss:Type="String">${xmlEscape(r.payment_method)}</Data></Cell>
          <Cell><Data ss:Type="String">${r.is_recurring ? 'Yes' : 'No'}</Data></Cell>
        </Row>`
        )
        .join('');

      const spreadsheetXml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
  xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Styles>
    <Style ss:ID="Header">
      <Font ss:Bold="1" ss:Color="#FFFFFF"/>
      <Interior ss:Color="#0F766E" ss:Pattern="Solid"/>
    </Style>
    <Style ss:ID="Total">
      <Font ss:Bold="1"/>
      <Interior ss:Color="#F0FDFA" ss:Pattern="Solid"/>
    </Style>
  </Styles>
  <Worksheet ss:Name="Family Expenses">
    <Table>
      <Row>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Date</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Item / Note</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Category</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Amount</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Currency</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Paid By</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Payment Method</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Recurring</Data></Cell>
      </Row>
      ${xmlRows}
      <Row>
        <Cell ss:StyleID="Total"><Data ss:Type="String">TOTAL (${filtered.length} entries)</Data></Cell>
        <Cell ss:StyleID="Total"><Data ss:Type="String"></Data></Cell>
        <Cell ss:StyleID="Total"><Data ss:Type="String"></Data></Cell>
        <Cell ss:StyleID="Total"><Data ss:Type="Number">${total.toFixed(2)}</Data></Cell>
        <Cell ss:StyleID="Total"><Data ss:Type="String">${xmlEscape(session.family.currency)}</Data></Cell>
        <Cell ss:StyleID="Total"><Data ss:Type="String"></Data></Cell>
        <Cell ss:StyleID="Total"><Data ss:Type="String"></Data></Cell>
        <Cell ss:StyleID="Total"><Data ss:Type="String"></Data></Cell>
      </Row>
    </Table>
  </Worksheet>
</Workbook>`;

      return new NextResponse(spreadsheetXml, {
        status: 200,
        headers: {
          'Content-Type': 'application/vnd.ms-excel; charset=utf-8',
          'Content-Disposition': `attachment; filename="${safeFamilySlug}-expenses-${periodLabel}.xls"`,
        },
      });
    }

    const headers = [
      'Date',
      'Item / Note',
      'Category',
      'Amount',
      'Currency',
      'Paid By',
      'Payment Method',
      'Recurring',
    ];
    const lines = [
      headers.map(csvEscape).join(','),
      ...filtered.map((r) =>
        [
          r.expense_date,
          r.item_name,
          r.category,
          Number(r.amount).toFixed(2),
          session.family!.currency,
          r.paid_by_name,
          r.payment_method,
          r.is_recurring ? 'Yes' : 'No',
        ]
          .map(csvEscape)
          .join(',')
      ),
      [
        `TOTAL (${filtered.length} items)`,
        '',
        '',
        total.toFixed(2),
        session.family.currency,
        '',
        '',
        '',
      ]
        .map(csvEscape)
        .join(','),
    ];

    // Prepend UTF-8 BOM for clean Excel opening
    const csvContent = `\uFEFF${lines.join('\r\n')}`;

    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${safeFamilySlug}-expenses-${periodLabel}.csv"`,
      },
    });
  } catch (error) {
    console.error('Export error:', error);
    return NextResponse.json(
      { error: 'Failed to export expenses.' },
      { status: 500 }
    );
  }
}
