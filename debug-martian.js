import fs from 'fs'
import { markdownToBlocks } from '@tryfabric/martian'

async function testOriginalMarkdown() {
  console.log('测试原始markdown文本的martian转换...')

  // 读取原始文件
  const originalContent = fs.readFileSync('./tmp/table-error.md', 'utf8')

  try {
    console.log('🔄 正在转换原始markdown...')
    const blocks = markdownToBlocks(originalContent)
    console.log('✅ 转换成功!')
    console.log(`总共生成了 ${blocks.length} 个blocks`)

    // 查找所有表格blocks
    const tableBlocks = blocks.filter(block => block.type === 'table')
    console.log(`找到 ${tableBlocks.length} 个表格blocks`)

    if (tableBlocks.length > 0) {
      tableBlocks.forEach((table, index) => {
        console.log(`\n表格 ${index + 1}:`)
        if (table.table && table.table.children) {
          const rows = table.table.children.filter(child => child.type === 'table_row')
          console.log(`  总行数: ${rows.length}`)

          rows.forEach((row, rowIndex) => {
            if (row.table_row && row.table_row.cells) {
              console.log(`  第${rowIndex + 1}行: ${row.table_row.cells.length} 列`)
              // 显示每行的内容（前3个字符）
              row.table_row.cells.forEach((cell, cellIndex) => {
                if (cell.length > 0 && cell[0].text) {
                  const content = cell[0].text.content.substring(0, 20)
                  console.log(`    列${cellIndex + 1}: "${content}..."`)
                }
              })
            }
          })
        }
      })
    }
  } catch (error) {
    console.error('❌ 转换失败:')
    console.error('错误类型:', error.constructor.name)
    console.error('错误信息:', error.message)

    // 尝试逐段测试
    console.log('\n🔍 开始逐段测试...')
    const sections = originalContent.split('\n---\n')

    sections.forEach((section, index) => {
      if (section.trim() && section.includes('|')) {
        console.log(`\n测试段落 ${index + 1}:`)
        try {
          const sectionBlocks = markdownToBlocks(section)
          console.log(`✅ 段落 ${index + 1} 转换成功 (${sectionBlocks.length} blocks)`)
        } catch (sectionError) {
          console.error(`❌ 段落 ${index + 1} 转换失败:`, sectionError.message)
          console.log('问题段落内容:')
          console.log(section.substring(0, 300) + '...')
        }
      }
    })
  }
}

// 测试特定的表格片段
async function testSpecificTables() {
  console.log('\n🔬 测试特定表格片段...')

  // 从原始文件中提取表格
  const content = fs.readFileSync('./tmp/table-error.md', 'utf8')
  const lines = content.split('\n')

  // 查找所有表格
  const tables = []
  let currentTable = []
  let inTable = false

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]

    if (line.trim().startsWith('|') && line.trim().endsWith('|')) {
      if (!inTable) {
        inTable = true
        currentTable = [line]
      } else {
        currentTable.push(line)
      }
    } else if (inTable) {
      // 表格结束
      if (currentTable.length > 0) {
        tables.push({
          startLine: i - currentTable.length,
          content: currentTable.join('\n'),
          lines: currentTable,
        })
      }
      inTable = false
      currentTable = []
    }
  }

  // 处理最后一个表格
  if (inTable && currentTable.length > 0) {
    tables.push({
      startLine: lines.length - currentTable.length,
      content: currentTable.join('\n'),
      lines: currentTable,
    })
  }

  console.log(`找到 ${tables.length} 个表格`)

  // 测试每个表格
  tables.forEach((table, index) => {
    console.log(`\n测试表格 ${index + 1} (从第${table.startLine + 1}行开始):`)
    console.log('表格内容:')
    console.log(table.content)

    try {
      const blocks = markdownToBlocks(table.content)
      console.log('✅ 转换成功')

      // 检查表格结构
      if (blocks.length > 0 && blocks[0].type === 'table') {
        const tableBlock = blocks[0]
        if (tableBlock.table && tableBlock.table.children) {
          const rows = tableBlock.table.children.filter(child => child.type === 'table_row')
          const columnCounts = rows.map(row => row.table_row?.cells?.length || 0)
          const uniqueCounts = [...new Set(columnCounts)]

          console.log(`  表格行数: ${rows.length}`)
          console.log(`  每行列数: ${columnCounts.join(', ')}`)

          if (uniqueCounts.length > 1) {
            console.log('  ⚠️  发现列数不一致的问题!')
            console.log(`  不同的列数: ${uniqueCounts.join(', ')}`)
          } else {
            console.log('  ✅ 所有行列数一致')
          }
        }
      }
    } catch (error) {
      console.error('❌ 转换失败:', error.message)
    }
  })
}

// 运行测试
testOriginalMarkdown()
  .then(() => {
    return testSpecificTables()
  })
  .catch(console.error)
