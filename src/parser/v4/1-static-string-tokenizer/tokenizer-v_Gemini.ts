type Token = { type: string; value: string; start: number; end: number };

function tokenize(input: string, rootContext: any): Token[] {
  const stack: Array<{ ctx: any; step: number }> = [{ ctx: rootContext, step: 0 }];
  const queue: Token[] = [];
  const tokens: Token[] = [];
  let pos = 0;
  
  while (pos <= input.length && stack.length > 0) {
    if (queue.length > 0) {
      tokens.push(queue.shift()!);
      continue;
    }
    
    const frame = stack[stack.length - 1];
    const ctx = frame.ctx;
    
    if (ctx.until) {
      const slice = input.slice(pos);
      const match = ctx.until.regex.exec(slice);
      
      if (!match) {
        if (slice.length > 0) {
          tokens.push({ type: ctx.type, value: slice, start: pos, end: input.length });
          pos = input.length;
        }
        stack.pop();
        continue;
      }
      
      if (match.index > 0) {
        tokens.push({
          type: ctx.type,
          value: slice.slice(0, match.index),
          start: pos,
          end: pos + match.index,
        });
      }
      
      // Кладем в queue то, что нашли до границы (например, хвостовые пробелы),
      // а сам разделитель (#, \n, ${) оставляем на pos + match.index для верхнего контекста.
      const trail = match.groups?.trail ?? "";
      if (trail.length > 0) {
        queue.push({
          type: "SPACE",
          value: trail,
          start: pos + match.index,
          end: pos + match.index + trail.length,
        });
      }
      
      pos += match.index + trail.length;
      stack.pop();
      continue;
    }
    
    if (ctx.sequence) {
      if (frame.step >= ctx.sequence.length) {
        stack.pop();
        continue;
      }
      const item = ctx.sequence[frame.step++];
      
      if (item.templates) {
        const hit = matchTemplates(item.templates, input, pos);
        if (!hit) {
          if (item.optional) continue;
          throw new Error(`Unexpected token at ${pos}`);
        }
        tokens.push({ type: item.type ?? ctx.type, value: hit.value, start: pos, end: pos + hit.value.length });
        pos += hit.value.length;
        continue;
      }
      
      stack.push({ ctx: item, step: 0 });
      continue;
    }
    
    if (ctx.select) {
      let matched = false;
      for (const branch of ctx.select) {
        if (branch.exit && canMatch(branch, input, pos)) {
          stack.pop();
          matched = true;
          break;
        }
        if (canMatch(branch, input, pos)) {
          stack.push({ ctx: branch, step: 0 });
          matched = true;
          break;
        }
      }
      if (!matched) {
        stack.pop();
      }
    }
  }
  
  return tokens;
}


/*
 Что зафиксировать прямо сейчас, чтобы не упереться в грабли
 Гард от зависания на пустом шаге: если за одну итерацию цикла stack не изменился, queue не изменился и pos не сдвинулся — бросайте ошибку/выходите, иначе на битом конфиге легко поймать вечный цикл.
 
 Разделители (#, \n, ${) не кладём в queue внутри RAW_VALUE: пусть их съест внешний контекст (ENVS / VALUE), так меньше шансов рассинхронизировать pos и start/end.
 
 optional: true на SPACE в ENV_VAR_EXPRESSION: убирает необходимость в * внутри spaceTemplate, если вы всё-таки захотите отличать пустой SPACE от реального.


 */

