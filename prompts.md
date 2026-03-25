
# Prompt que extraiu questões específicas do CLAUDE.md para criar regras específicas para controllers, services e testes.

```
quero separar algumas regras do @CLAUDE.md, vamos criar claude rules.                                    
questões dos controllers ficam em controllers.md e atingem somente os arquivos de controllers.             
questões dos services ficam em services.md e atingem somente os arquivos de services.                      
questões de testes ficam em testing.md e atingem somente os arquivos de testes. 
```


## Prompt que adicionou regras gerais do projeto no CLAUDE.md, como o fato de ser uma API REST, seguir boas práticas do REST, testar toda funcionalidade e trabalhar com modo strict do TypeScript.

```
separamos as rules, mas mesmo assim quero manter no claude.md questões gerais, como o projeto é uma api  
rest e temos que seguir as boas práticas do rest e que toda funcionalidade deve ser testada e que devemos  
sempre trabalhar com modo strict do typescript, acrescente isto no @CLAUDE.md, para manter as regras gerais do projeto.
```

## Prompt que criou regras específicas para os testes, como a nomenclatura dos arquivos de teste, a definição de testes de unidade e integração, e a importância de segmentar cada teste para validar um cenário por vez.

```
vamos melhorar as rules em @.claude/rules/testing.md                                                    
  os testes de integração terão um sufixo *.int.spec.ts".                                                  
  a unidade dos testes de unidade é testar fazendo mocks quando a dependência é externa, como banco de     
  dados, http e etc. qualquer outra estrutura pode ser declarada diretamente.                              
  não há problemas ter testes de unidade e de integração de um artefato, pois, podemos testar coisas mais  
  básicas na unidade e testar a integração com as dependências externas na integração.                     
  os testes e2e testam o sistema de ponta a ponta. devemos preparar os dados do banco, realizar as         
  chamadas necessárias e avaliar respostas http, status code, erro e dados recebidos.                      
  os testes não devem ser apenas lineares, a ideia de criar os testes é para descobrir bugs, validar       
  comportamentos, definir documentação de como as coisas funcionam e descobrir edge cases, por isso,       
  precisamos segmentar cada teste, ou seja, cada teste deve validar um cenário por vez.
```

## Prompt que criou o planejamento de ação global do projeto, focado nas fases do projeto para organizar o desenvolvimento, criando uma visão de alto nível das fases, organizando fases dependentes e independentes.

```
dado o @docs/PRD.md eu quero um planejamento de ação global foco nas fase do     
projeto para organizar o                                                        
  desenvolvimento, este arquivo é uma visão de alto nível, não é um arquivo técnico de     
baixo nível. Devemos pensar nas fases, organizando fases dependentes e      
independente
```

## Prompt que criou o planejamento de ação detalhado das fases do projeto, focado em baixo nível, criando um checklist de tarefas a serem realizadas em cada fase, expandindo a visão do que precisa ser implementado.

```
dado o @docs/high-level-plan.md e o @PRD.md, eu quero um planejamento de ação baseado em cada fase/funcionalidade. A ideia é expandir a visão do que     
precisa ser implementado, esta é uma visão de baixo nível da fase, quero controlar o desenvolvimento tendo um todo-list do que precisa  
ser feito. não é um documento que foque em codificação, mas nos pontos a serem desenvolvidos
```

## Prompt que criou o planejamento de ação detalhado da fase 1 do projeto, criando um checklist de tarefas a serem realizadas para implementar a fase 1, expandindo a visão do que precisa ser implementado nesta fase.

```
vamos planejar a implementação da fase 1 que está em @docs/low-level-plan.md,  contendo um checklist de cada tarefa 
```