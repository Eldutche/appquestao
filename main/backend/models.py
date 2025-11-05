from flask_sqlalchemy import SQLAlchemy
from datetime import datetime

db = SQLAlchemy()

class Questao(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    enunciado = db.Column(db.Text, nullable=False)
    tipo = db.Column(db.String(20), nullable=False)  # 'multipla_escolha' ou 'certo_errado'
    materia = db.Column(db.String(100), nullable=True)
    assunto = db.Column(db.String(100), nullable=True)
    dificuldade = db.Column(db.String(20), nullable=True) # 'facil', 'media', 'dificil'
    banca = db.Column(db.String(100), nullable=True)  # <-- NOVO CAMPO

    opcoes = db.relationship('Opcao', backref='questao', lazy=True, cascade='all, delete-orphan')
    respostas_usuario = db.relationship('RespostaUsuario', backref='questao', lazy=True, cascade='all, delete-orphan')

    def __repr__(self):
        return f'<Questao {self.id}>'


class Opcao(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    questao_id = db.Column(db.Integer, db.ForeignKey('questao.id'), nullable=False)
    texto = db.Column(db.Text, nullable=False)
    correta = db.Column(db.Boolean, default=False)

    def __repr__(self):
        return f'<Opcao {self.id}>'

class RespostaUsuario(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    questao_id = db.Column(db.Integer, db.ForeignKey('questao.id'), nullable=False)
    opcao_id = db.Column(db.Integer, db.ForeignKey('opcao.id'), nullable=True) # Para multipla escolha
    resposta_certo_errado = db.Column(db.Boolean, nullable=True) # Para certo ou errado
    acertou = db.Column(db.Boolean, nullable=False)
    timestamp = db.Column(db.DateTime, default=datetime.utcnow)

    def __repr__(self):
        return f'<RespostaUsuario {self.id}>'

