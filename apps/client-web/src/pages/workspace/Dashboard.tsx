export default function Dashboard() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-gray-900">工作台</h2>
        <p className="text-sm text-gray-500 mt-1">欢迎回来，这是您的客户工作台概览</p>
      </div>

      {/* Stats cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: '云手机设备', value: '0', color: 'blue' },
          { label: '已上传视频', value: '0', color: 'indigo' },
          { label: 'DLC 等级', value: 'Lv.1', color: 'amber' },
          { label: 'DVSF 余额', value: '0.00', color: 'emerald' },
        ].map((stat) => (
          <div key={stat.label} className="bg-white rounded-xl p-5 border border-gray-100 shadow-sm">
            <p className="text-sm text-gray-500">{stat.label}</p>
            <p className={`text-2xl font-bold mt-1 text-${stat.color}-600`}>{stat.value}</p>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-xl p-6 border border-gray-100 shadow-sm">
        <h3 className="font-semibold text-gray-900 mb-3">最近动态</h3>
        <p className="text-sm text-gray-400">暂无数据</p>
      </div>
    </div>
  );
}
