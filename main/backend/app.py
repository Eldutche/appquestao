from flask import Flask, jsonify, request, send_from_directory
from flask_sqlalchemy import SQLAlchemy
from flask_cors import CORS
import os
from dotenv import load_dotenv
from models import db, Questao, Opcao, RespostaUsuario

load_dotenv()  # Carrega variáveis do .env

app = Flask(__name__)
CORS(app)

# --- Configuração do Banco de Dados ---
db_url = os.getenv("DATABASE_URL")

# Configuração para usar SQLite local
db_path = os.path.join(app.instance_path, 'database.db')
db_url = f"sqlite:///{db_path}"

# Cria o diretório 'instance' se não existir
if not os.path.exists(app.instance_path):
    os.makedirs(app.instance_path)

app.config["SQLALCHEMY_DATABASE_URI"] = db_url
app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False






CORS(app)

db.init_app(app)

with app.app_context():
    db.create_all()


# --- Rotas da API para Questões ---

@app.route('/api/questoes/import', methods=['POST'])
def import_questoes():
    data = request.get_json()
    if not isinstance(data, list):
        return jsonify({'message': 'O corpo da requisição deve ser uma lista de questões.'}), 400

    questoes_adicionadas = 0
    erros = []

    for item in data:
        try:
            new_questao = Questao(
                enunciado=item['enunciado'],
                tipo=item['tipo'],
                materia=item.get('materia'),
                assunto=item.get('assunto'),
                dificuldade=item.get('dificuldade'),
                banca=item.get('banca')
            )
            db.session.add(new_questao)
            db.session.flush() # Para obter o ID da nova questão

            if item['tipo'] == 'multipla_escolha' and 'opcoes' in item:
                for opt in item['opcoes']:
                    new_opcao = Opcao(
                        questao_id=new_questao.id,
                        texto=opt['texto'],
                        correta=opt.get('correta', False)
                    )
                    db.session.add(new_opcao)
            elif item['tipo'] == 'certo_errado' and 'resposta_correta' in item:
                # Para certo ou errado, criamos duas opções, uma para 'Certo' e outra para 'Errado'
                resposta_correta_str = item['resposta_correta']
                
                opcao_certo = Opcao(
                    questao_id=new_questao.id,
                    texto='Certo',
                    correta=resposta_correta_str == 'Certo'
                )
                opcao_errado = Opcao(
                    questao_id=new_questao.id,
                    texto='Errado',
                    correta=resposta_correta_str == 'Errado'
                )
                db.session.add(opcao_certo)
                db.session.add(opcao_errado)
            
            questoes_adicionadas += 1

        except KeyError as e:
            erros.append(f"Erro de campo obrigatório ausente: {e} na questão {item.get('enunciado', 'sem enunciado')[:50]}...")
            db.session.rollback()
        except Exception as e:
            erros.append(f"Erro desconhecido ao processar questão {item.get('enunciado', 'sem enunciado')[:50]}...: {str(e)}")
            db.session.rollback()

    if not erros:
        db.session.commit()
        return jsonify({'message': f'{questoes_adicionadas} questões importadas com sucesso!'}), 201
    else:
        # Se houver erros, faz um rollback de todas as transações pendentes (se não tiver sido feito no loop)
        # e retorna o status de erro com a lista de problemas.
        db.session.rollback()
        return jsonify({
            'message': f'Importação concluída com {questoes_adicionadas} questões adicionadas, mas com {len(erros)} erros.',
            'erros': erros
        }), 207 # Multi-Status


from flask import request
# ...

@app.route('/api/questoes', methods=['GET'])
def get_questoes():
    materia = request.args.get('materia')
    assunto = request.args.get('assunto')
    dificuldade = request.args.get('dificuldade')
    banca = request.args.get('banca')  # NOVO FILTRO

    query = Questao.query
    if materia:
        query = query.filter(Questao.materia == materia)
    if assunto:
        query = query.filter(Questao.assunto == assunto)
    if dificuldade:
        query = query.filter(Questao.dificuldade == dificuldade)
    if banca:  # NOVO FILTRO
        query = query.filter(Questao.banca == banca)

    questoes = query.all()
    output = []
    for questao in questoes:
        ...

        opcoes_data = []
        for opcao in questao.opcoes:
            opcoes_data.append({
                'id': opcao.id,
                'texto': opcao.texto,
                'correta': opcao.correta
            })
        output.append({
            'id': questao.id,
            'enunciado': questao.enunciado,
            'tipo': questao.tipo,
            'materia': questao.materia,
            'assunto': questao.assunto,
            'dificuldade': questao.dificuldade,
            'opcoes': opcoes_data,
            'banca': questao.banca
        })
    return jsonify(output)

@app.route('/api/questoes/<int:id>', methods=['GET'])
def get_questao(id):
    questao = Questao.query.get_or_404(id)
    opcoes_data = []
    for opcao in questao.opcoes:
        opcoes_data.append({
            'id': opcao.id,
            'texto': opcao.texto,
            'banca': questao.banca,
            'correta': opcao.correta
        })
    return jsonify({
        'id': questao.id,
        'enunciado': questao.enunciado,
        'tipo': questao.tipo,
        'materia': questao.materia,
        'assunto': questao.assunto,
        'dificuldade': questao.dificuldade,
        'banca': questao.banca,

        'opcoes': opcoes_data
    })

@app.route('/api/questoes', methods=['POST'])
def add_questao():
    data = request.get_json()
    new_questao = Questao(
        enunciado=data['enunciado'],
        tipo=data['tipo'],
        materia=data.get('materia'),
        assunto=data.get('assunto'),
        dificuldade=data.get('dificuldade'),
        banca=data.get('banca')
    )
    db.session.add(new_questao)
    db.session.commit()

    if data['tipo'] == 'multipla_escolha' and 'opcoes' in data:
        for opt in data['opcoes']:
            new_opcao = Opcao(
                questao_id=new_questao.id,
                texto=opt['texto'],
                correta=opt.get('correta', False)
            )
            db.session.add(new_opcao)
    elif data['tipo'] == 'certo_errado' and 'resposta_correta' in data:
        # Para certo ou errado, criamos duas opções, uma para 'Certo' e outra para 'Errado'
        # A opção 'correta' será marcada como True para a resposta certa
        opcao_certo = Opcao(
            questao_id=new_questao.id,
            texto='Certo',
            correta=data['resposta_correta'] == 'Certo'
        )
        opcao_errado = Opcao(
            questao_id=new_questao.id,
            texto='Errado',
            correta=data['resposta_correta'] == 'Errado'
        )
        db.session.add(opcao_certo)
        db.session.add(opcao_errado)

    db.session.commit()
    return jsonify({'message': 'Questão adicionada com sucesso!', 'id': new_questao.id}), 201

@app.route('/api/questoes/<int:id>', methods=['PUT'])
def update_questao(id):
    questao = Questao.query.get_or_404(id)
    data = request.get_json()

    questao.enunciado = data.get('enunciado', questao.enunciado)
    questao.tipo = data.get('tipo', questao.tipo)
    questao.materia = data.get('materia', questao.materia)
    questao.assunto = data.get('assunto', questao.assunto)
    questao.dificuldade = data.get('dificuldade', questao.dificuldade)
    questao.banca = data.get('banca', questao.banca)


    # Atualiza opções existentes ou adiciona novas
    if questao.tipo == 'multipla_escolha' and 'opcoes' in data:
        # Remove opções antigas que não estão na nova lista
        Opcao.query.filter_by(questao_id=id).delete()
        for opt in data['opcoes']:
            new_opcao = Opcao(
                questao_id=id,
                texto=opt['texto'],
                correta=opt.get('correta', False)
            )
            db.session.add(new_opcao)
    elif questao.tipo == 'certo_errado' and 'resposta_correta' in data:
        Opcao.query.filter_by(questao_id=id).delete()
        opcao_certo = Opcao(
            questao_id=id,
            texto='Certo',
            correta=data['resposta_correta'] == 'Certo'
        )
        opcao_errado = Opcao(
            questao_id=id,
            texto='Errado',
            correta=data['resposta_correta'] == 'Errado'
        )
        db.session.add(opcao_certo)
        db.session.add(opcao_errado)

    db.session.commit()
    return jsonify({'message': 'Questão atualizada com sucesso!'})

@app.route('/api/questoes/<int:id>', methods=['DELETE'])
def delete_questao(id):
    try:
        questao = Questao.query.get_or_404(id)
        
        # Primeiro, exclui as respostas do usuário associadas
        RespostaUsuario.query.filter_by(questao_id=id).delete()
        
        # Depois, exclui as opções associadas
        Opcao.query.filter_by(questao_id=id).delete()
        
        # Finalmente, exclui a questão
        db.session.delete(questao)
        db.session.commit()
        
        return jsonify({'message': 'Questão excluída com sucesso!'})
    except Exception as e:
        db.session.rollback()
        print(f"Erro ao excluir questão: {str(e)}")
        return jsonify({'message': 'Erro interno do servidor ao excluir questão'}), 500
# --- Rotas da API para Respostas e Dashboard ---

@app.route('/api/responder/<int:questao_id>', methods=['POST'])
def responder_questao(questao_id):
    data = request.get_json()
    questao = Questao.query.get_or_404(questao_id)
    acertou = False

    if questao.tipo == 'multipla_escolha':
        opcao_selecionada_id = data.get('opcao_id')
        if not opcao_selecionada_id:
            return jsonify({'message': 'Opção selecionada é obrigatória para questões de múltipla escolha.'}), 400
        opcao_selecionada = Opcao.query.get_or_404(opcao_selecionada_id)
        acertou = opcao_selecionada.correta
        new_resposta = RespostaUsuario(
            questao_id=questao_id,
            opcao_id=opcao_selecionada_id,
            acertou=acertou
        )
    elif questao.tipo == 'certo_errado':
        resposta_usuario_str = data.get('resposta_certo_errado') # 'Certo' ou 'Errado'
        if not resposta_usuario_str:
            return jsonify({'message': 'Resposta (Certo/Errado) é obrigatória para questões de certo ou errado.'}), 400
        
        # Encontra a opção correta para a questão
        opcao_correta_obj = Opcao.query.filter_by(questao_id=questao_id, correta=True).first()
        if not opcao_correta_obj:
            return jsonify({'message': 'Questão de certo ou errado sem resposta correta definida.'}), 500

        acertou = (opcao_correta_obj.texto == resposta_usuario_str)
        new_resposta = RespostaUsuario(
            questao_id=questao_id,
            resposta_certo_errado=(resposta_usuario_str == 'Certo'),
            acertou=acertou
        )
    else:
        return jsonify({'message': 'Tipo de questão inválido.'}), 400

    db.session.add(new_resposta)
    db.session.commit()
    return jsonify({'message': 'Resposta registrada com sucesso!', 'acertou': acertou}), 201

@app.route('/api/dashboard', methods=['GET'])
def get_dashboard_data():
    total_questoes = Questao.query.count()
    total_respostas = RespostaUsuario.query.count()
    total_acertos = RespostaUsuario.query.filter_by(acertou=True).count()
    total_erros = total_respostas - total_acertos

    percentual_acertos = (total_acertos / total_respostas * 100) if total_respostas > 0 else 0
    percentual_erros = (total_erros / total_respostas * 100) if total_respostas > 0 else 0

    # Estatísticas por matéria, assunto, dificuldade
    stats_por_categoria = {}
    categorias = ['materia', 'assunto', 'dificuldade', 'banca']

    for cat in categorias:
        stats_por_categoria[cat] = []
        # Agrupa questões por categoria e conta acertos/erros
        # Isso é um pouco mais complexo com SQLAlchemy e precisa de joins ou subqueries
        # Para simplificar, vamos iterar e agregar (menos eficiente para grandes volumes)
        
        # Poderíamos fazer algo como:
        # from sqlalchemy import func
        # db.session.query(Questao.materia, func.count(RespostaUsuario.id), func.sum(RespostaUsuario.acertou)).\
        #    join(RespostaUsuario).group_by(Questao.materia).all()
        
        # Para este exemplo, vamos fazer de forma mais simples e menos otimizada
        # para evitar complexidade excessiva no primeiro rascunho.
        # Uma implementação mais robusta usaria queries agregadas.

        # Para cada categoria, vamos buscar as questões e suas respostas
        # e calcular as estatísticas.
        # Isso será feito de forma mais eficiente em uma revisão futura, se necessário.
        
        # Exemplo simplificado para 'materia':
        if cat == 'materia':
            materias = db.session.query(Questao.materia).distinct().all()
            for m in materias:
                materia_nome = m[0]
                if materia_nome is None: continue
                questoes_da_materia = Questao.query.filter_by(materia=materia_nome).all()
                respostas_da_materia = RespostaUsuario.query.filter(RespostaUsuario.questao_id.in_([q.id for q in questoes_da_materia])).all()
                acertos_materia = sum(1 for r in respostas_da_materia if r.acertou)
                total_respostas_materia = len(respostas_da_materia)
                stats_por_categoria[cat].append({
                    'nome': materia_nome,
                    'total_respostas': total_respostas_materia,
                    'acertos': acertos_materia,
                    'erros': total_respostas_materia - acertos_materia,
                    'percentual_acertos': (acertos_materia / total_respostas_materia * 100) if total_respostas_materia > 0 else 0
                })
        # Repetir para 'assunto' e 'dificuldade'
        if cat == 'assunto':
            assuntos = db.session.query(Questao.assunto).distinct().all()
            for a in assuntos:
                assunto_nome = a[0]
                if assunto_nome is None: continue
                questoes_do_assunto = Questao.query.filter_by(assunto=assunto_nome).all()
                respostas_do_assunto = RespostaUsuario.query.filter(RespostaUsuario.questao_id.in_([q.id for q in questoes_do_assunto])).all()
                acertos_assunto = sum(1 for r in respostas_do_assunto if r.acertou)
                total_respostas_assunto = len(respostas_do_assunto)
                stats_por_categoria[cat].append({
                    'nome': assunto_nome,
                    'total_respostas': total_respostas_assunto,
                    'acertos': acertos_assunto,
                    'erros': total_respostas_assunto - acertos_assunto,
                    'percentual_acertos': (acertos_assunto / total_respostas_assunto * 100) if total_respostas_assunto > 0 else 0
                })
        if cat == 'dificuldade':
            dificuldades = db.session.query(Questao.dificuldade).distinct().all()
            for d in dificuldades:
                dificuldade_nome = d[0]
                if dificuldade_nome is None: continue
                questoes_da_dificuldade = Questao.query.filter_by(dificuldade=dificuldade_nome).all()
                respostas_da_dificuldade = RespostaUsuario.query.filter(RespostaUsuario.questao_id.in_([q.id for q in questoes_da_dificuldade])).all()
                acertos_dificuldade = sum(1 for r in respostas_da_dificuldade if r.acertou)
                total_respostas_dificuldade = len(respostas_da_dificuldade)
                stats_por_categoria[cat].append({
                    'nome': dificuldade_nome,
                    'total_respostas': total_respostas_dificuldade,
                    'acertos': acertos_dificuldade,
                    'erros': total_respostas_dificuldade - acertos_dificuldade,
                    'percentual_acertos': (acertos_dificuldade / total_respostas_dificuldade * 100) if total_respostas_dificuldade > 0 else 0
                })

    if cat == 'banca':
            bancas = db.session.query(Questao.banca).distinct().all()
            for b in bancas:
                banca_nome = b[0]
                if banca_nome is None: continue
                questoes_da_banca = Questao.query.filter_by(banca=banca_nome).all()
                respostas_da_banca = RespostaUsuario.query.filter(RespostaUsuario.questao_id.in_([q.id for q in questoes_da_banca])).all()
                acertos_banca = sum(1 for r in respostas_da_banca if r.acertou)
                total_respostas_banca = len(respostas_da_banca)
                stats_por_categoria[cat].append({
                    'nome': banca_nome,
                    'total_respostas': total_respostas_banca,
                    'acertos': acertos_banca,
                    'erros': total_respostas_banca - acertos_banca,
                    'percentual_acertos': (acertos_banca / total_respostas_banca * 100) if total_respostas_banca > 0 else 0
                })

    return jsonify({
        'total_questoes': total_questoes,
        'total_respostas': total_respostas,
        'total_acertos': total_acertos,
        'total_erros': total_erros,
        'percentual_acertos': percentual_acertos,
        'percentual_erros': percentual_erros,
        'stats_por_categoria': stats_por_categoria
    })
# Servir frontend (index.html, css, js)
@app.route('/')
def serve_index():
    return send_from_directory('../frontend', 'index.html')

@app.route('/<path:path>')
def serve_static(path):
    return send_from_directory('../frontend', path)


if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)
