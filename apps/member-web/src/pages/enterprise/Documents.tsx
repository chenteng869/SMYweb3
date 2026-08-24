import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  FolderOpen,
  Plus,
  Search,
  Upload,
  Download,
  Eye,
  Trash2,
  FileText,
  FileImage,
  FileSpreadsheet,
  File,
} from 'lucide-react';
import { toast } from 'sonner';

const categories = ['全部', '合同', '证书', '报告', '其他'];

const mockDocs = [
  { id: 1, name: '营业执照_太初合一.pdf', type: '证书', size: '2.4 MB', uploadedAt: '2024-03-15', category: 'certificate' },
  { id: 2, name: '税务登记证.pdf', type: '证书', size: '1.1 MB', uploadedAt: '2024-03-20', category: 'certificate' },
  { id: 3, name: 'WOPC服务协议_v3.pdf', type: '合同', size: '856 KB', uploadedAt: '2024-06-01', category: 'contract' },
  { id: 4, name: 'Q1财务报表.xlsx', type: '报告', size: '320 KB', uploadedAt: '2025-04-10', category: 'report' },
  { id: 5, name: 'KYC审核通过证明.png', type: '证书', size: '1.8 MB', uploadedAt: '2024-06-15', category: 'certificate' },
  { id: 6, name: '银行开户许可.jpg', type: '证书', size: '950 KB', uploadedAt: '2024-04-01', category: 'certificate' },
];

const fileIconMap: Record<string, any> = {
  pdf: FileText,
  xlsx: FileSpreadsheet,
  png: FileImage,
  jpg: FileImage,
};

function getFileIcon(filename: string) {
  const ext = filename.split('.').pop() || '';
  return fileIconMap[ext] || File;
}

export default function Documents() {
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('全部');

  const filtered = mockDocs.filter((d) => {
    const matchSearch = d.name.toLowerCase().includes(search.toLowerCase());
    const matchCat = activeCategory === '全部' || d.type === activeCategory;
    return matchSearch && matchCat;
  });

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">文档中心</h2>
          <p className="text-sm text-muted-foreground">上传和管理企业相关文档</p>
        </div>
        <Button><Upload className="w-4 h-4 mr-1" /> 上传文档</Button>
      </div>

      {/* 分类筛选 + 搜索 */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {categories.map((cat) => (
            <Button
              key={cat}
              variant={activeCategory === cat ? 'default' : 'outline'}
              size="sm"
              onClick={() => setActiveCategory(cat)}
              className="whitespace-nowrap"
            >
              {cat}
            </Button>
          ))}
        </div>
        <div className="relative sm:max-w-xs w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="搜索文件名..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
        </div>
      </div>

      {/* 文档列表 */}
      {filtered.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <FolderOpen className="w-12 h-12 mx-auto text-muted-foreground/30 mb-3" />
            <p className="text-muted-foreground">暂无文档</p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-accent/30">
                  <th className="text-left py-3 px-4 font-medium text-muted-foreground">文件名</th>
                  <th className="text-left py-3 px-4 font-medium text-muted-foreground hidden sm:table-cell">类型</th>
                  <th className="text-right py-3 px-4 font-medium text-muted-foreground hidden md:table-cell">大小</th>
                  <th className="text-left py-3 px-4 font-medium text-muted-foreground hidden lg:table-cell">上传时间</th>
                  <th className="text-right py-3 px-4 font-medium text-muted-foreground">操作</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((doc) => {
                  const Icon = getFileIcon(doc.name);
                  return (
                    <tr key={doc.id} className="border-b border-border last:border-0 hover:bg-accent/30 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <Icon className="w-5 h-5 text-blue-500 shrink-0" />
                          <span className="font-medium truncate max-w-[200px]">{doc.name}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 hidden sm:table-cell"><Badge variant="secondary" className="text-xs">{doc.type}</Badge></td>
                      <td className="py-3 px-4 text-right text-muted-foreground hidden md:table-cell">{doc.size}</td>
                      <td className="py-3 px-4 text-muted-foreground hidden lg:table-cell">{doc.uploadedAt}</td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1">
                          <Button variant="ghost" size="icon" className="h-8 w-8"><Eye className="w-4 h-4" /></Button>
                          <Button variant="ghost" size="icon" className="h-8 w-8"><Download className="w-4 h-4" /></Button>
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive"><Trash2 className="w-4 h-4" /></Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
